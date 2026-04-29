import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";

import { requireUserOr401 } from "@/lib/auth";
import { assertSameOrigin } from "@/lib/auth/csrf";
import { getDb } from "@/lib/db/client";
import { setRepoDocProfile } from "@/lib/db/repository";
import {
  docProfiles,
  installations,
  repos,
  type DocProfile,
} from "@/lib/db/schema";
import { PLAN_LIMITS } from "@/lib/plans";

/**
 * PATCH /api/repos/[org]/[repo]/profile
 *
 * Set the documentation depth profile for one connected repo. Same shape
 * as the language endpoint: 401 if no session, 404 if the repo is not
 * owned by the caller, 403 if the requested profile isn't allowed on the
 * caller's plan (e.g. Free trying to pick `detailed`).
 */
export async function PATCH(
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

  const profile = (body as { docProfile?: unknown } | null)?.docProfile;
  if (typeof profile !== "string" || !(docProfiles as readonly string[]).includes(profile)) {
    return NextResponse.json(
      { error: `docProfile must be one of: ${docProfiles.join(", ")}` },
      { status: 400 },
    );
  }

  const limits = PLAN_LIMITS[auth.user.plan];
  if (!limits.allowedProfiles.includes(profile as DocProfile)) {
    return NextResponse.json(
      { error: `${profile} requires a paid plan` },
      { status: 403 },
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

  await setRepoDocProfile(owned.id, profile as DocProfile);
  return NextResponse.json({ ok: true });
}
