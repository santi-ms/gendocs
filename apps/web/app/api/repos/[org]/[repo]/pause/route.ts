import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";

import { requireUserOr401 } from "@/lib/auth";
import { assertSameOrigin } from "@/lib/auth/csrf";
import { getDb } from "@/lib/db/client";
import { setRepoPaused } from "@/lib/db/repository";
import { installations, repos } from "@/lib/db/schema";

/**
 * POST /api/repos/[org]/[repo]/pause
 *
 * Toggle pause on a connected repo. Body: `{ paused: boolean }`. Paused
 * repos stay connected (the GitHub App install is untouched) but the
 * worker no-ops on incoming events with `skipReason="repo-paused"`. Use
 * cases: maintenance windows, archiving without losing config.
 *
 * Auth: same shape as language/profile endpoints — 404 hides the repo
 * from non-owners.
 */
export async function POST(
  req: Request,
  ctx: { params: Promise<{ org: string; repo: string }> },
) {
  const csrf = assertSameOrigin(req);
  if (csrf) return csrf;
  const auth = await requireUserOr401();
  if (auth.error) return auth.error;

  const { org, repo } = await ctx.params;
  const fullName = `${org}/${repo}`;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  const paused = (body as { paused?: unknown } | null)?.paused;
  if (typeof paused !== "boolean") {
    return NextResponse.json({ error: "paused must be a boolean" }, { status: 400 });
  }

  const db = getDb();
  const [owned] = await db
    .select({ id: repos.id })
    .from(repos)
    .innerJoin(installations, eq(repos.installationId, installations.id))
    .where(and(eq(repos.fullName, fullName), eq(installations.userId, auth.user.id)))
    .limit(1);
  if (!owned) {
    return NextResponse.json({ error: "Repo not found" }, { status: 404 });
  }

  await setRepoPaused(owned.id, paused);
  return NextResponse.json({ ok: true, paused });
}
