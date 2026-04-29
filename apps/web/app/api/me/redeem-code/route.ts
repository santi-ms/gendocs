import { NextResponse } from "next/server";

import { requireUserOr401 } from "@/lib/auth";
import { assertSameOrigin } from "@/lib/auth/csrf";
import {
  clearOverLimitReposUpToCap,
  countRecentRedemptionAttempts,
  logRedemptionAttempt,
  redeemCode,
} from "@/lib/db/repository";
import { PLAN_LIMITS } from "@/lib/plans";

const RATE_LIMIT_WINDOW_MS = 5 * 60 * 1000; // 5 minutes
const RATE_LIMIT_MAX = 5; // attempts per window

/**
 * POST /api/me/redeem-code
 *
 * Atomically validate a code and upgrade the caller's plan. On success we
 * also try to re-enable any repos that were flagged `over_limit` from when
 * the user was on a smaller plan, up to the new cap.
 *
 * Rate-limited per-user: 5 attempts (success or failure) in any 5-minute
 * window — every submission is audited via `redemption_attempts`. The
 * window is rolling, not fixed, so a brute-forcer can't burst-then-wait.
 *
 * Errors map 1:1 to the strings returned by `redeemCode`:
 *  - invalid_code, expired, exhausted, already_redeemed
 */
export async function POST(req: Request) {
  const csrf = assertSameOrigin(req);
  if (csrf) return csrf;
  const auth = await requireUserOr401();
  if (auth.error) return auth.error;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const code = (body as { code?: unknown } | null)?.code;
  if (typeof code !== "string" || code.trim().length === 0) {
    return NextResponse.json({ error: "code is required" }, { status: 400 });
  }

  // Rate limit BEFORE any DB lookup so an attacker can't enumerate codes
  // by burning DB time on each guess.
  const recent = await countRecentRedemptionAttempts({
    userId: auth.user.id,
    windowMs: RATE_LIMIT_WINDOW_MS,
  });
  if (recent >= RATE_LIMIT_MAX) {
    return NextResponse.json(
      { error: "rate_limited" },
      { status: 429, headers: { "Retry-After": String(Math.ceil(RATE_LIMIT_WINDOW_MS / 1000)) } },
    );
  }

  const result = await redeemCode({ code, userId: auth.user.id });

  // Audit every attempt. Best-effort: don't fail the response if it errors.
  try {
    await logRedemptionAttempt({
      userId: auth.user.id,
      code,
      succeeded: result.ok,
    });
  } catch (err) {
    console.error("[redeem-code] failed to log attempt", err);
  }

  if (!result.ok) {
    const status = result.error === "invalid_code" ? 404 : 409;
    return NextResponse.json({ error: result.error }, { status });
  }

  // Best-effort: free up over-limit repos to fit under the new cap.
  const newCap = PLAN_LIMITS[result.plan].repos;
  const restored = await clearOverLimitReposUpToCap({
    userId: auth.user.id,
    newRepoCap: newCap,
  });

  return NextResponse.json({ ok: true, plan: result.plan, reposRestored: restored });
}
