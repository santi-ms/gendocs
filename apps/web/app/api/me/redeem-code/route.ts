import { NextResponse } from "next/server";

import { requireUserOr401 } from "@/lib/auth";
import { clearOverLimitReposUpToCap, redeemCode } from "@/lib/db/repository";
import { PLAN_LIMITS } from "@/lib/plans";

/**
 * POST /api/me/redeem-code
 *
 * Atomically validate a code and upgrade the caller's plan. On success we
 * also try to re-enable any repos that were flagged `over_limit` from when
 * the user was on a smaller plan, up to the new cap.
 *
 * Errors map 1:1 to the strings returned by `redeemCode`:
 *  - invalid_code, expired, exhausted, already_redeemed
 */
export async function POST(req: Request) {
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

  const result = await redeemCode({ code, userId: auth.user.id });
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
