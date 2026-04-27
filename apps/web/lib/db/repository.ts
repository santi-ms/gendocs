import { and, desc, eq, inArray, isNull } from "drizzle-orm";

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
  const now = new Date();
  const [inst] = await db
    .update(installations)
    .set({ uninstalledAt: now })
    .where(eq(installations.githubInstallationId, githubInstallationId))
    .returning();
  // Cascade: disconnect every repo owned by this install so it stops
  // showing in the dashboard. Skip already-disconnected rows so we don't
  // overwrite their original disconnect timestamp.
  if (inst) {
    await db
      .update(repos)
      .set({ disconnectedAt: now })
      .where(and(eq(repos.installationId, inst.id), isNull(repos.disconnectedAt)));
  }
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

/**
 * Repo + the most recent job attached to it. Drives the /repos table:
 * status comes from the latest job's status, "last PR" from the latest
 * succeeded job, "last sync" from the latest job's `to_sha`.
 *
 * Implementation: one round-trip — pull all active repos, then a single
 * grouped query for each repo's max(job.id). Two queries total regardless
 * of repo count, fine for the dashboard sizes we expect.
 */
export interface RepoWithLatestJob {
  repo: typeof repos.$inferSelect;
  latestJob: typeof jobs.$inferSelect | null;
  latestSucceededJob: typeof jobs.$inferSelect | null;
}

export async function listAllReposWithLatestJob(): Promise<RepoWithLatestJob[]> {
  const db = getDb();
  const repoRows = await db
    .select()
    .from(repos)
    .where(isNull(repos.disconnectedAt));
  if (repoRows.length === 0) return [];

  const repoIds = repoRows.map((r) => r.id);
  const allJobs = await db
    .select()
    .from(jobs)
    .where(inArray(jobs.repoId, repoIds));

  const latestByRepo = new Map<number, typeof jobs.$inferSelect>();
  const latestSucceededByRepo = new Map<number, typeof jobs.$inferSelect>();
  for (const j of allJobs) {
    const cur = latestByRepo.get(j.repoId);
    if (!cur || j.id > cur.id) latestByRepo.set(j.repoId, j);
    if (j.status === "succeeded") {
      const curS = latestSucceededByRepo.get(j.repoId);
      if (!curS || j.id > curS.id) latestSucceededByRepo.set(j.repoId, j);
    }
  }

  return repoRows
    .map((r) => ({
      repo: r,
      latestJob: latestByRepo.get(r.id) ?? null,
      latestSucceededJob: latestSucceededByRepo.get(r.id) ?? null,
    }))
    .sort((a, b) => {
      const ax = a.latestJob?.startedAt?.getTime() ?? a.repo.connectedAt.getTime();
      const bx = b.latestJob?.startedAt?.getTime() ?? b.repo.connectedAt.getTime();
      return bx - ax;
    });
}

export async function findRepoWithJobs(fullName: string, jobLimit = 30) {
  const db = getDb();
  const [repo] = await db
    .select()
    .from(repos)
    .where(eq(repos.fullName, fullName))
    .limit(1);
  if (!repo) return null;

  const jobRows = await db
    .select()
    .from(jobs)
    .where(eq(jobs.repoId, repo.id))
    .orderBy(desc(jobs.id))
    .limit(jobLimit);

  return { repo, jobs: jobRows };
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
