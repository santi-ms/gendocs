import { NextResponse } from "next/server";
import { and, eq, inArray } from "drizzle-orm";

import { requireUserOr401 } from "@/lib/auth";
import { assertSameOrigin } from "@/lib/auth/csrf";
import { getDb } from "@/lib/db/client";
import { setRepoDocProfile, setRepoLanguage } from "@/lib/db/repository";
import {
  docProfiles,
  installations,
  repoLanguages,
  repos,
  type DocProfile,
  type RepoLanguage,
} from "@/lib/db/schema";
import { PLAN_LIMITS } from "@/lib/plans";

interface RepoChoice {
  repoId: number;
  language: RepoLanguage;
  docProfile?: DocProfile;
}

/**
 * POST /api/onboarding/language
 *
 * Persists the per-repo language choice from the onboarding screen onto the
 * `repos` row. The worker reads it on the next run; `auto` means "detect
 * from README on first run and persist the result".
 *
 * Auth: requires a valid session (401 otherwise) AND every targeted repo
 * must belong to an installation owned by the caller (403 otherwise).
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

  const choices = parseBody(body);
  if (typeof choices === "string") {
    return NextResponse.json({ error: choices }, { status: 400 });
  }

  const db = getDb();
  const repoIds = choices.map((c) => c.repoId);
  const owned = await db
    .select({ id: repos.id })
    .from(repos)
    .innerJoin(installations, eq(repos.installationId, installations.id))
    .where(and(inArray(repos.id, repoIds), eq(installations.userId, auth.user.id)));

  if (owned.length !== repoIds.length) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  // Validate every chosen profile against the user's plan before mutating
  // anything — partial writes are confusing for the form.
  const limits = PLAN_LIMITS[auth.user.plan];
  for (const c of choices) {
    if (c.docProfile && !limits.allowedProfiles.includes(c.docProfile)) {
      return NextResponse.json(
        { error: `${c.docProfile} requires a paid plan` },
        { status: 403 },
      );
    }
  }

  for (const { repoId, language, docProfile } of choices) {
    await setRepoLanguage(repoId, language);
    if (docProfile) await setRepoDocProfile(repoId, docProfile);
  }

  return NextResponse.json({ ok: true });
}

function parseBody(input: unknown): RepoChoice[] | string {
  if (!input || typeof input !== "object") return "Body must be an object";
  const reposField = (input as { repos?: unknown }).repos;
  if (!Array.isArray(reposField) || reposField.length === 0) {
    return "`repos` must be a non-empty array";
  }
  const out: RepoChoice[] = [];
  for (const r of reposField) {
    if (!r || typeof r !== "object") return "Each repo entry must be an object";
    const repoId = (r as { repoId?: unknown }).repoId;
    const language = (r as { language?: unknown }).language;
    const docProfile = (r as { docProfile?: unknown }).docProfile;
    if (typeof repoId !== "number" || !Number.isInteger(repoId) || repoId <= 0) {
      return "repoId must be a positive integer";
    }
    if (
      typeof language !== "string" ||
      !(repoLanguages as readonly string[]).includes(language)
    ) {
      return `language must be one of: ${repoLanguages.join(", ")}`;
    }
    let parsedProfile: DocProfile | undefined;
    if (docProfile !== undefined) {
      if (
        typeof docProfile !== "string" ||
        !(docProfiles as readonly string[]).includes(docProfile)
      ) {
        return `docProfile must be one of: ${docProfiles.join(", ")}`;
      }
      parsedProfile = docProfile as DocProfile;
    }
    out.push({ repoId, language: language as RepoLanguage, docProfile: parsedProfile });
  }
  return out;
}
