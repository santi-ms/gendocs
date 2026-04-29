import { and, desc, eq, gte, ilike, inArray, isNull, lt, sql } from "drizzle-orm";

import { currentPeriodBounds } from "@/lib/plans";

import { getDb } from "./client";
import {
  installations,
  jobs,
  redemptionAttempts,
  redemptionCodes,
  redemptions,
  repos,
  sessions,
  usagePeriods,
  users,
  type DocProfile,
  type JobKind,
  type JobStatus,
  type NewSession,
  type PlanTier,
  type RepoLanguage,
} from "./schema";

/* ---------- Users & sessions ---------- */

export async function upsertUserByGithub(args: {
  githubUserId: number;
  login: string;
  avatarUrl: string | null;
  /** Primary verified email from GitHub. NULL keeps any existing value. */
  email?: string | null;
}) {
  const db = getDb();
  const insertValues: typeof users.$inferInsert = {
    githubUserId: args.githubUserId,
    login: args.login,
    avatarUrl: args.avatarUrl,
  };
  if (args.email != null) insertValues.email = args.email;

  const updateSet: Partial<typeof users.$inferInsert> = {
    login: args.login,
    avatarUrl: args.avatarUrl,
    lastSeenAt: new Date(),
  };
  // Only overwrite stored email when we actually got one back. Avoids
  // erasing a previously-good address if a later /user/emails call fails.
  if (args.email != null) updateSet.email = args.email;

  const [row] = await db
    .insert(users)
    .values(insertValues)
    .onConflictDoUpdate({
      target: users.githubUserId,
      set: updateSet,
    })
    .returning();
  return row!;
}

export async function touchUserLastSeen(userId: number) {
  const db = getDb();
  await db.update(users).set({ lastSeenAt: new Date() }).where(eq(users.id, userId));
}

export async function createSession(row: NewSession) {
  const db = getDb();
  await db.insert(sessions).values(row);
}

export async function findSessionWithUser(sessionId: string) {
  const db = getDb();
  const [row] = await db
    .select({ session: sessions, user: users })
    .from(sessions)
    .innerJoin(users, eq(sessions.userId, users.id))
    .where(eq(sessions.id, sessionId))
    .limit(1);
  return row ?? null;
}

export async function deleteSession(sessionId: string) {
  const db = getDb();
  await db.delete(sessions).where(eq(sessions.id, sessionId));
}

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

/**
 * Bind an installation to a user. Used both at the end of the install
 * callback (when we know the installer's user) and by the self-claim path
 * for legacy / pre-auth installs.
 */
export async function assignInstallationOwner(args: {
  installationId: number;
  userId: number;
}) {
  const db = getDb();
  await db
    .update(installations)
    .set({ userId: args.userId })
    .where(eq(installations.id, args.installationId));
}

export async function listInstallationsByUser(userId: number) {
  const db = getDb();
  return db
    .select()
    .from(installations)
    .where(and(eq(installations.userId, userId), isNull(installations.uninstalledAt)));
}

/**
 * Claim every orphan install whose `account_login` matches the user's
 * GitHub login. Idempotent: subsequent calls are no-ops once everything
 * is claimed. Cheap (indexed on account_login) so safe to run on every
 * login + as a fallback in /repos.
 *
 * Org installs aren't matched here (their accountLogin is the org, not
 * the user). Use `claimInstallsByGithubIds` after fetching the user's
 * installation list from GitHub for those.
 */
export async function claimOrphanInstallsForUser(args: {
  userId: number;
  login: string;
}) {
  const db = getDb();
  const claimed = await db
    .update(installations)
    .set({ userId: args.userId })
    .where(
      and(
        isNull(installations.userId),
        eq(installations.accountLogin, args.login),
        isNull(installations.uninstalledAt),
      ),
    )
    .returning({ id: installations.id });
  return claimed.length;
}

/**
 * Claim a specific set of GitHub installation IDs for a user. Used after
 * `GET /user/installations` returns the authoritative list of installs the
 * user can manage (personal + orgs). Only updates orphan rows so we never
 * yank an install away from another owner.
 */
export async function claimInstallsByGithubIds(args: {
  userId: number;
  githubInstallationIds: number[];
}) {
  if (args.githubInstallationIds.length === 0) return 0;
  const db = getDb();
  const claimed = await db
    .update(installations)
    .set({ userId: args.userId })
    .where(
      and(
        isNull(installations.userId),
        inArray(installations.githubInstallationId, args.githubInstallationIds),
      ),
    )
    .returning({ id: installations.id });
  return claimed.length;
}

/* ---------- Repos ---------- */

export async function upsertRepo(args: {
  installationId: number;
  fullName: string;
  defaultBranch: string;
  /** Webhook decides this based on the owner's plan + current repo count. */
  overLimit?: boolean;
  /** Initial profile, set on insert only. Subsequent edits go via setRepoDocProfile. */
  initialDocProfile?: DocProfile;
}) {
  const db = getDb();
  const insertValues: typeof repos.$inferInsert = {
    installationId: args.installationId,
    fullName: args.fullName,
    defaultBranch: args.defaultBranch,
    overLimit: args.overLimit ?? false,
  };
  if (args.initialDocProfile) insertValues.docProfile = args.initialDocProfile;

  const [row] = await db
    .insert(repos)
    .values(insertValues)
    .onConflictDoUpdate({
      target: repos.fullName,
      set: {
        installationId: args.installationId,
        defaultBranch: args.defaultBranch,
        disconnectedAt: null,
        // overLimit/docProfile are sticky on conflict — only set on insert.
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

export async function listReposByUser(userId: number): Promise<RepoWithLatestJob[]> {
  const db = getDb();
  const repoRows = await db
    .select({ repo: repos })
    .from(repos)
    .innerJoin(installations, eq(repos.installationId, installations.id))
    .where(and(isNull(repos.disconnectedAt), eq(installations.userId, userId)));
  if (repoRows.length === 0) return [];

  const repoList = repoRows.map((r) => r.repo);
  const repoIds = repoList.map((r) => r.id);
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

  return repoList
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

export interface ActivityRow {
  job: typeof jobs.$inferSelect;
  repoFullName: string;
  org: string;
  name: string;
}

/**
 * Cross-repo job feed for /activity. Jobs the caller owns, newest first.
 */
export async function listRecentJobsForUser(
  userId: number,
  limit = 50,
): Promise<ActivityRow[]> {
  const db = getDb();
  const rows = await db
    .select({ job: jobs, repoFullName: repos.fullName })
    .from(jobs)
    .innerJoin(repos, eq(jobs.repoId, repos.id))
    .innerJoin(installations, eq(repos.installationId, installations.id))
    .where(eq(installations.userId, userId))
    .orderBy(desc(jobs.id))
    .limit(limit);
  return rows.map((r) => {
    const [org, name] = r.repoFullName.split("/") as [string, string];
    return { job: r.job, repoFullName: r.repoFullName, org, name };
  });
}

export interface UsageBreakdown {
  repoFullName: string;
  jobs: number;
  tokens: number;
  cost: number;
  lastRunAt: Date | null;
  lastRunStatus: JobStatus | null;
}

export interface UsageDaily {
  date: string; // YYYY-MM-DD
  tokens: number;
}

export interface UsageSnapshot {
  totals: {
    jobs: number;
    succeededJobs: number;
    failedJobs: number;
    tokens: number;
    cost: number;
  };
  daily: UsageDaily[];
  breakdown: UsageBreakdown[];
}

/**
 * Aggregate /usage data for the last `days` days, scoped to one user.
 * Single round-trip; we group in JS because the dataset is small.
 */
export async function getUsageForUser(
  userId: number,
  days = 30,
): Promise<UsageSnapshot> {
  const db = getDb();
  const sinceMs = Date.now() - days * 24 * 60 * 60 * 1000;
  const rows = await db
    .select({ job: jobs, repoFullName: repos.fullName })
    .from(jobs)
    .innerJoin(repos, eq(jobs.repoId, repos.id))
    .innerJoin(installations, eq(repos.installationId, installations.id))
    .where(eq(installations.userId, userId));

  const inWindow = rows.filter((r) => r.job.startedAt.getTime() >= sinceMs);

  const totals = {
    jobs: inWindow.length,
    succeededJobs: 0,
    failedJobs: 0,
    tokens: 0,
    cost: 0,
  };

  const dailyMap = new Map<string, number>();
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(Date.now() - i * 24 * 60 * 60 * 1000);
    dailyMap.set(d.toISOString().slice(0, 10), 0);
  }

  const breakdownMap = new Map<string, UsageBreakdown>();

  for (const r of inWindow) {
    const j = r.job;
    if (j.status === "succeeded") totals.succeededJobs++;
    if (j.status === "failed") totals.failedJobs++;
    totals.tokens += j.tokensUsed ?? 0;
    totals.cost += j.costUsd ?? 0;

    const day = j.startedAt.toISOString().slice(0, 10);
    if (dailyMap.has(day)) {
      dailyMap.set(day, dailyMap.get(day)! + (j.tokensUsed ?? 0));
    }

    const cur = breakdownMap.get(r.repoFullName) ?? {
      repoFullName: r.repoFullName,
      jobs: 0,
      tokens: 0,
      cost: 0,
      lastRunAt: null,
      lastRunStatus: null,
    };
    cur.jobs++;
    cur.tokens += j.tokensUsed ?? 0;
    cur.cost += j.costUsd ?? 0;
    if (!cur.lastRunAt || j.startedAt > cur.lastRunAt) {
      cur.lastRunAt = j.startedAt;
      cur.lastRunStatus = j.status;
    }
    breakdownMap.set(r.repoFullName, cur);
  }

  return {
    totals,
    daily: Array.from(dailyMap.entries()).map(([date, tokens]) => ({ date, tokens })),
    breakdown: Array.from(breakdownMap.values()).sort((a, b) => b.tokens - a.tokens),
  };
}

/**
 * Everything the manual "Run now" endpoint needs in one round-trip:
 * the repo, its installation (we need the GitHub installation ID to mint
 * a token), and the latest job (to compute fromSha and to refuse if a
 * run is already in flight). All scoped to the caller via installations.user_id.
 */
export async function getRepoForTrigger(fullName: string, userId: number) {
  const db = getDb();
  const [row] = await db
    .select({ repo: repos, installation: installations })
    .from(repos)
    .innerJoin(installations, eq(repos.installationId, installations.id))
    .where(
      and(
        eq(repos.fullName, fullName),
        eq(installations.userId, userId),
        isNull(repos.disconnectedAt),
      ),
    )
    .limit(1);
  if (!row) return null;

  const [latest] = await db
    .select()
    .from(jobs)
    .where(eq(jobs.repoId, row.repo.id))
    .orderBy(desc(jobs.id))
    .limit(1);

  return { repo: row.repo, installation: row.installation, latestJob: latest ?? null };
}

/**
 * One job + its repo, scoped to an owner. Drives /repos/[org]/[repo]/jobs/[jobId].
 * Returns null when the job doesn't exist, doesn't belong to the requested
 * repo, or isn't owned by `userId`. Callers should 404 in any of those cases.
 */
export async function findJobForUser(args: {
  jobId: number;
  fullName: string;
  userId: number;
}) {
  const db = getDb();
  const [row] = await db
    .select({ job: jobs, repo: repos })
    .from(jobs)
    .innerJoin(repos, eq(jobs.repoId, repos.id))
    .innerJoin(installations, eq(repos.installationId, installations.id))
    .where(
      and(
        eq(jobs.id, args.jobId),
        eq(repos.fullName, args.fullName),
        eq(installations.userId, args.userId),
      ),
    )
    .limit(1);
  return row ?? null;
}

/**
 * Repo + jobs for the detail page, scoped to an owner. Returns null when
 * the repo doesn't exist OR isn't owned by `userId` — callers should
 * 404 in either case (avoids leaking existence of repos to non-owners).
 */
export async function findRepoWithJobsForUser(
  fullName: string,
  userId: number,
  jobLimit = 30,
) {
  const db = getDb();
  const [row] = await db
    .select({ repo: repos })
    .from(repos)
    .innerJoin(installations, eq(repos.installationId, installations.id))
    .where(and(eq(repos.fullName, fullName), eq(installations.userId, userId)))
    .limit(1);
  if (!row) return null;

  const jobRows = await db
    .select()
    .from(jobs)
    .where(eq(jobs.repoId, row.repo.id))
    .orderBy(desc(jobs.id))
    .limit(jobLimit);

  return { repo: row.repo, jobs: jobRows };
}

export async function setRepoPaused(repoId: number, paused: boolean) {
  const db = getDb();
  await db
    .update(repos)
    .set({ pausedAt: paused ? new Date() : null })
    .where(eq(repos.id, repoId));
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

/* ---------- Plan / usage / redemption ---------- */

/**
 * Lazily upsert the current month's usage period for a user. Returns the
 * row. Cheap (one SQL round-trip via UPSERT), safe to call before every
 * job-pre-flight check.
 */
export async function ensureCurrentUsagePeriod(userId: number) {
  const db = getDb();
  const { start, end } = currentPeriodBounds();
  const [row] = await db
    .insert(usagePeriods)
    .values({ userId, periodStart: start, periodEnd: end })
    .onConflictDoNothing({ target: [usagePeriods.userId, usagePeriods.periodStart] })
    .returning();
  if (row) return row;
  const [existing] = await db
    .select()
    .from(usagePeriods)
    .where(and(eq(usagePeriods.userId, userId), eq(usagePeriods.periodStart, start)))
    .limit(1);
  return existing!;
}

/**
 * Add the cost of a finished job to the user's current period. Called from
 * the job-completion path; safe to call multiple times because each
 * Inngest run only completes once.
 */
export async function addCostToCurrentPeriod(args: { userId: number; costUsd: number }) {
  const db = getDb();
  await ensureCurrentUsagePeriod(args.userId);
  const { start } = currentPeriodBounds();
  await db
    .update(usagePeriods)
    .set({
      costUsdAccumulated: sql`${usagePeriods.costUsdAccumulated} + ${args.costUsd}`,
      jobsCount: sql`${usagePeriods.jobsCount} + 1`,
    })
    .where(and(eq(usagePeriods.userId, args.userId), eq(usagePeriods.periodStart, start)));
}

/**
 * Resolve the owning user for a repo by joining through installations.
 * Returns null for orphan installs (legacy / pre-auth) — callers should
 * skip enforcement in that case rather than refuse outright.
 */
export async function findUserForRepo(fullName: string) {
  const db = getDb();
  const [row] = await db
    .select({ user: users })
    .from(repos)
    .innerJoin(installations, eq(repos.installationId, installations.id))
    .innerJoin(users, eq(installations.userId, users.id))
    .where(eq(repos.fullName, fullName))
    .limit(1);
  return row?.user ?? null;
}

/**
 * How many active (non-disconnected) repos this user has across all their
 * installations. Drives the "X / Y repos used" UI and the over-limit flag
 * applied at webhook time.
 */
export async function countActiveReposForUser(userId: number): Promise<number> {
  const db = getDb();
  const [row] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(repos)
    .innerJoin(installations, eq(repos.installationId, installations.id))
    .where(
      and(
        eq(installations.userId, userId),
        isNull(repos.disconnectedAt),
        eq(repos.overLimit, false),
      ),
    );
  return row?.count ?? 0;
}

/** Switch a user's plan. Stamps `plan_updated_at`. */
export async function setUserPlan(args: { userId: number; plan: PlanTier }) {
  const db = getDb();
  await db
    .update(users)
    .set({ plan: args.plan, planUpdatedAt: new Date() })
    .where(eq(users.id, args.userId));
}

/**
 * On upgrade, walk the user's `over_limit` repos in connection order and
 * un-flag the first N that fit under the new plan's repo cap. Idempotent.
 */
export async function clearOverLimitReposUpToCap(args: {
  userId: number;
  newRepoCap: number;
}) {
  const db = getDb();
  const active = await countActiveReposForUser(args.userId);
  const slots = Math.max(0, args.newRepoCap - active);
  if (slots <= 0) return 0;

  const overLimitRows = await db
    .select({ id: repos.id })
    .from(repos)
    .innerJoin(installations, eq(repos.installationId, installations.id))
    .where(
      and(
        eq(installations.userId, args.userId),
        eq(repos.overLimit, true),
        isNull(repos.disconnectedAt),
      ),
    )
    .orderBy(repos.connectedAt)
    .limit(slots);
  if (overLimitRows.length === 0) return 0;

  const ids = overLimitRows.map((r) => r.id);
  await db.update(repos).set({ overLimit: false }).where(inArray(repos.id, ids));
  return ids.length;
}

/**
 * Count how many redemption attempts (failed + successful) a user made in
 * the last `windowMs` milliseconds. Drives the rate limiter on
 * /api/me/redeem-code.
 */
export async function countRecentRedemptionAttempts(args: {
  userId: number;
  windowMs: number;
}): Promise<number> {
  const db = getDb();
  const since = new Date(Date.now() - args.windowMs);
  const [row] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(redemptionAttempts)
    .where(
      and(
        eq(redemptionAttempts.userId, args.userId),
        gte(redemptionAttempts.attemptedAt, since),
      ),
    );
  return row?.count ?? 0;
}

/**
 * Append an audit row to `redemption_attempts`. Best-effort — failures
 * shouldn't block the redemption flow itself. The row is later read by
 * `countRecentRedemptionAttempts` for throttling and (when we add it)
 * an admin-side abuse view.
 */
export async function logRedemptionAttempt(args: {
  userId: number;
  code: string;
  succeeded: boolean;
}) {
  const db = getDb();
  // Truncate to keep the DB row bounded if a user spams long strings.
  const codeAttempted = args.code.slice(0, 128);
  await db
    .insert(redemptionAttempts)
    .values({ userId: args.userId, codeAttempted, succeeded: args.succeeded });
}

/**
 * Idempotent code redemption. Atomic via the UNIQUE on `(code_id, user_id)`
 * — concurrent redeems by the same user collapse into a single insert.
 *
 * Errors:
 *  - "invalid_code"      lookup failed
 *  - "expired"           past expires_at
 *  - "exhausted"         uses_count >= max_uses
 *  - "already_redeemed"  this user already redeemed this code
 */
export async function redeemCode(args: { code: string; userId: number }): Promise<
  | { ok: true; plan: PlanTier }
  | { ok: false; error: "invalid_code" | "expired" | "exhausted" | "already_redeemed" }
> {
  const db = getDb();
  const trimmed = args.code.trim();
  if (!trimmed) return { ok: false, error: "invalid_code" };

  const [code] = await db
    .select()
    .from(redemptionCodes)
    .where(ilike(redemptionCodes.code, trimmed))
    .limit(1);
  if (!code) return { ok: false, error: "invalid_code" };

  if (code.expiresAt && code.expiresAt.getTime() < Date.now()) {
    return { ok: false, error: "expired" };
  }
  if (code.usesCount >= code.maxUses) {
    return { ok: false, error: "exhausted" };
  }

  // Insert the redemption row first; the UNIQUE collapses concurrent
  // attempts. If insert hit the constraint, this user already redeemed
  // this code.
  try {
    await db.insert(redemptions).values({ codeId: code.id, userId: args.userId });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    if (/unique|duplicate/i.test(msg)) {
      return { ok: false, error: "already_redeemed" };
    }
    throw err;
  }

  // Bump uses_count gated on max_uses to prevent races between two
  // different users redeeming the last slot.
  const bumped = await db
    .update(redemptionCodes)
    .set({ usesCount: sql`${redemptionCodes.usesCount} + 1` })
    .where(and(eq(redemptionCodes.id, code.id), lt(redemptionCodes.usesCount, code.maxUses)))
    .returning({ id: redemptionCodes.id });

  if (bumped.length === 0) {
    // Lost the race — back out the redemption row so the slot stays
    // closed and the user can retry with a different code.
    await db
      .delete(redemptions)
      .where(and(eq(redemptions.codeId, code.id), eq(redemptions.userId, args.userId)));
    return { ok: false, error: "exhausted" };
  }

  await setUserPlan({ userId: args.userId, plan: code.grantsPlan });
  return { ok: true, plan: code.grantsPlan };
}

/* ---------- Admin ---------- */

export async function listAllUsersForAdmin(limit = 100) {
  const db = getDb();
  return db.select().from(users).orderBy(desc(users.createdAt)).limit(limit);
}

export async function listAllCodesForAdmin(limit = 100) {
  const db = getDb();
  return db
    .select()
    .from(redemptionCodes)
    .orderBy(desc(redemptionCodes.createdAt))
    .limit(limit);
}

export async function createRedemptionCode(args: {
  code: string;
  grantsPlan: PlanTier;
  maxUses: number;
  expiresAt: Date | null;
  createdByUserId: number;
}) {
  const db = getDb();
  const [row] = await db
    .insert(redemptionCodes)
    .values({
      code: args.code,
      grantsPlan: args.grantsPlan,
      maxUses: args.maxUses,
      expiresAt: args.expiresAt,
      createdByUserId: args.createdByUserId,
    })
    .returning();
  return row!;
}

export async function deleteRedemptionCode(codeId: number) {
  const db = getDb();
  await db.delete(redemptionCodes).where(eq(redemptionCodes.id, codeId));
}

/* ---------- Doc profile ---------- */

export async function setRepoDocProfile(repoId: number, docProfile: DocProfile) {
  const db = getDb();
  await db.update(repos).set({ docProfile }).where(eq(repos.id, repoId));
}
