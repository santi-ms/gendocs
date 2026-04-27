import { NextResponse } from "next/server";
import { and, eq, inArray } from "drizzle-orm";

import { requireUserOr401 } from "@/lib/auth";
import { getDb } from "@/lib/db/client";
import { setRepoLanguage } from "@/lib/db/repository";
import {
  installations,
  repoLanguages,
  repos,
  type RepoLanguage,
} from "@/lib/db/schema";

interface RepoChoice {
  repoId: number;
  language: RepoLanguage;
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

  for (const { repoId, language } of choices) {
    await setRepoLanguage(repoId, language);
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
    if (typeof repoId !== "number" || !Number.isInteger(repoId) || repoId <= 0) {
      return "repoId must be a positive integer";
    }
    if (
      typeof language !== "string" ||
      !(repoLanguages as readonly string[]).includes(language)
    ) {
      return `language must be one of: ${repoLanguages.join(", ")}`;
    }
    out.push({ repoId, language: language as RepoLanguage });
  }
  return out;
}
