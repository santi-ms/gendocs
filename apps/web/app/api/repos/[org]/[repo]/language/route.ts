import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";

import { requireUserOr401 } from "@/lib/auth";
import { assertSameOrigin } from "@/lib/auth/csrf";
import { getDb } from "@/lib/db/client";
import { setRepoLanguage } from "@/lib/db/repository";
import { installations, repoLanguages, repos, type RepoLanguage } from "@/lib/db/schema";

/**
 * PATCH /api/repos/[org]/[repo]/language
 *
 * Change the doc-output language for a single connected repo. Used from
 * the Settings → Repos table when the user wants to switch language after
 * onboarding. The worker reads `repos.language` on the next run.
 *
 * Auth: requires a valid session AND the repo's installation must be owned
 * by the caller (404 otherwise — same shape as the run endpoint, avoids
 * leaking existence to non-owners).
 */
export async function PATCH(req: Request, ctx: { params: Promise<{ org: string; repo: string }> }) {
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

  const language = (body as { language?: unknown } | null)?.language;
  if (typeof language !== "string" || !(repoLanguages as readonly string[]).includes(language)) {
    return NextResponse.json(
      { error: `language must be one of: ${repoLanguages.join(", ")}` },
      { status: 400 },
    );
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

  await setRepoLanguage(owned.id, language as RepoLanguage);
  return NextResponse.json({ ok: true });
}
