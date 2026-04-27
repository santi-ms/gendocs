import { NextResponse } from "next/server";

import { setRepoLanguage } from "@/lib/db/repository";
import { repoLanguages, type RepoLanguage } from "@/lib/db/schema";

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
 * Phase 2.1: no auth check yet — that comes in 2.2 (GitHub OAuth). For now
 * anyone with a valid `repoId` can update; the install flow only ever
 * surfaces IDs that belong to the current installation.
 */
export async function POST(req: Request) {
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

  for (const { repoId, language } of choices) {
    await setRepoLanguage(repoId, language);
  }

  return NextResponse.json({ ok: true });
}

function parseBody(input: unknown): RepoChoice[] | string {
  if (!input || typeof input !== "object") return "Body must be an object";
  const repos = (input as { repos?: unknown }).repos;
  if (!Array.isArray(repos) || repos.length === 0) {
    return "`repos` must be a non-empty array";
  }
  const out: RepoChoice[] = [];
  for (const r of repos) {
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
