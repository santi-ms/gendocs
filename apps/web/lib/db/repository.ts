import { and, eq, isNull } from "drizzle-orm";

import { getDb } from "./client";
import {
  installations,
  jobs,
  repos,
  type JobKind,
  type JobStatus,
  type RepoLanguage,
} from "./schema";

/* ---------- Installations ---------- */

export async function upsertInstallation(args: {
  githubInstallationId: number;
  accountLogin: string;
  accountType: string;
}) {
  const db = getDb();
  const [row] = await db
    .insert(installations)
    .values({
      githubInstallationId: args.githubInstallationId,
      accountLogin: args.accountLogin,
      accountType: args.accountType,
    })
    .onConflictDoUpdate({
      target: installations.githubInstallationId,
      set: {
        accountLogin: args.accountLogin,
        accountType: args.accountType,
        uninstalledAt: null,
      },
    })
    .returning();
  return row!;
}

export async function markInstallationUninstalled(githubInstallationId: number) {
  const db = getDb();
  await db
    .update(installations)
    .set({ uninstalledAt: new Date() })
    .where(eq(installations.githubInstallationId, githubInstallationId));
}

export async function findInstallationByGithubId(githubInstallationId: number) {
  const db = getDb();
  const [row] = await db
    .select()
    .from(installations)
    .where(eq(installations.githubInstallationId, githubInstallationId))
    .limit(1);
  return row ?? null;
}

/* ---------- Repos ---------- */

export async function upsertRepo(args: {
  installationId: number;
  fullName: string;
  defaultBranch: string;
}) {
  const db = getDb();
  const [row] = await db
    .insert(repos)
    .values({
      installationId: args.installationId,
      fullName: args.fullName,
      defaultBranch: args.defaultBranch,
    })
    .onConflictDoUpdate({
      target: repos.fullName,
      set: {
        installationId: args.installationId,
        defaultBranch: args.defaultBranch,
        disconnectedAt: null,
      },
    })
    .returning();
  return row!;
}

export async function markRepoDisconnected(fullName: string) {
  const db = getDb();
  await db
    .update(repos)
    .set({ disconnectedAt: new Date() })
    .where(and(eq(repos.fullName, fullName), isNull(repos.disconnectedAt)));
}

export async function findRepoByFullName(fullName: string) {
  const db = getDb();
  const [row] = await db.select().from(repos).where(eq(repos.fullName, fullName)).limit(1);
  return row ?? null;
}

export async function listReposByInstallation(installationId: number) {
  const db = getDb();
  return db
    .select()
    .from(repos)
    .where(and(eq(repos.installationId, installationId), isNull(repos.disconnectedAt)));
}

export async function setRepoLanguage(repoId: number, language: RepoLanguage) {
  const db = getDb();
  await db.update(repos).set({ language }).where(eq(repos.id, repoId));
}

/* ---------- Jobs ---------- */

export async function startJob(args: {
  repoId: number;
  inngestRunId: string;
  kind: JobKind;
  fromSha: string | null;
  toSha: string;
}) {
  const db = getDb();
  const [row] = await db
    .insert(jobs)
    .values({
      repoId: args.repoId,
      inngestRunId: args.inngestRunId,
      kind: args.kind,
      fromSha: args.fromSha,
      toSha: args.toSha,
      status: "running",
    })
    .onConflictDoUpdate({
      target: jobs.inngestRunId,
      set: { status: "running", startedAt: new Date() },
    })
    .returning();
  return row!;
}

export async function completeJob(args: {
  inngestRunId: string;
  status: JobStatus;
  prNumber?: number | null;
  prUrl?: string | null;
  tokensUsed?: number | null;
  cacheReadTokens?: number | null;
  costUsd?: number | null;
  skipReason?: string | null;
  error?: { message: string; stack?: string } | null;
}) {
  const db = getDb();
  await db
    .update(jobs)
    .set({
      status: args.status,
      prNumber: args.prNumber ?? null,
      prUrl: args.prUrl ?? null,
      tokensUsed: args.tokensUsed ?? null,
      cacheReadTokens: args.cacheReadTokens ?? null,
      costUsd: args.costUsd ?? null,
      skipReason: args.skipReason ?? null,
      error: args.error ?? null,
      completedAt: new Date(),
    })
    .where(eq(jobs.inngestRunId, args.inngestRunId));
}
