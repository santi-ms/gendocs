import { and, desc, eq, gte, sql } from "drizzle-orm";

import { getDb } from "@/lib/db/client";
import {
  installations,
  jobs,
  redemptionAttempts,
  repos,
  usagePeriods,
  users,
  type JobStatus,
} from "@/lib/db/schema";
import { currentPeriodBounds, PLAN_LIMITS } from "@/lib/plans";
import { formatCost, formatTokens, timeAgo } from "@/lib/format";

export const dynamic = "force-dynamic";

/**
 * Admin-only operational dashboard. Live counts so I can sanity-check the
 * pipeline (queue depth, recent failures, capacity hot-spots) without
 * opening the DB. Covered by the admin layout's auth gate.
 */
export default async function AdminHealthPage() {
  const db = getDb();
  const now = new Date();
  const last24h = new Date(now.getTime() - 24 * 60 * 60 * 1000);

  const [
    queuedCount,
    runningCount,
    succeeded24h,
    failed24h,
    skipped24h,
    recentFailed,
    topCapacityUsers,
    failedRedeemAttempts1h,
  ] = await Promise.all([
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(jobs)
      .where(eq(jobs.status, "queued" as JobStatus)),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(jobs)
      .where(eq(jobs.status, "running" as JobStatus)),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(jobs)
      .where(and(eq(jobs.status, "succeeded" as JobStatus), gte(jobs.startedAt, last24h))),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(jobs)
      .where(and(eq(jobs.status, "failed" as JobStatus), gte(jobs.startedAt, last24h))),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(jobs)
      .where(and(eq(jobs.status, "skipped" as JobStatus), gte(jobs.startedAt, last24h))),
    db
      .select({ job: jobs, repoFullName: repos.fullName, login: users.login })
      .from(jobs)
      .innerJoin(repos, eq(jobs.repoId, repos.id))
      .innerJoin(installations, eq(repos.installationId, installations.id))
      .leftJoin(users, eq(installations.userId, users.id))
      .where(eq(jobs.status, "failed" as JobStatus))
      .orderBy(desc(jobs.id))
      .limit(10),
    (async () => {
      const { start } = currentPeriodBounds(now);
      return db
        .select({
          login: users.login,
          plan: users.plan,
          costUsdAccumulated: usagePeriods.costUsdAccumulated,
          jobsCount: usagePeriods.jobsCount,
        })
        .from(usagePeriods)
        .innerJoin(users, eq(usagePeriods.userId, users.id))
        .where(eq(usagePeriods.periodStart, start))
        .orderBy(desc(usagePeriods.costUsdAccumulated))
        .limit(10);
    })(),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(redemptionAttempts)
      .where(
        and(
          eq(redemptionAttempts.succeeded, false),
          gte(redemptionAttempts.attemptedAt, new Date(now.getTime() - 60 * 60 * 1000)),
        ),
      ),
  ]);

  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-[var(--color-foreground)]">
          Health
        </h1>
        <p className="mt-1.5 text-sm text-[var(--color-muted)]">
          Live operational stats. Refresh manually — no auto-poll.
        </p>
      </div>

      <section>
        <h2 className="mb-3 text-[11px] font-medium uppercase tracking-wider text-[var(--color-muted)]">
          Queue
        </h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Stat label="Queued" value={queuedCount[0]?.count ?? 0} />
          <Stat label="Running" value={runningCount[0]?.count ?? 0} />
          <Stat label="Failed redeems (1h)" value={failedRedeemAttempts1h[0]?.count ?? 0} />
          <Stat label="" value="" />
        </div>
      </section>

      <section>
        <h2 className="mb-3 text-[11px] font-medium uppercase tracking-wider text-[var(--color-muted)]">
          Last 24h
        </h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <Stat label="Succeeded" value={succeeded24h[0]?.count ?? 0} />
          <Stat label="Failed" value={failed24h[0]?.count ?? 0} />
          <Stat label="Skipped" value={skipped24h[0]?.count ?? 0} />
        </div>
      </section>

      <section className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)]">
        <header className="border-b border-[var(--color-border)] px-5 py-3">
          <h2 className="text-sm font-medium text-[var(--color-foreground)]">
            Recent failed jobs
          </h2>
        </header>
        {recentFailed.length === 0 ? (
          <div className="px-5 py-10 text-center text-sm text-[var(--color-muted)]">
            No failed jobs. 🎉
          </div>
        ) : (
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[var(--color-border)] bg-[var(--color-background)]/40">
              <tr className="text-[11px] uppercase tracking-wider text-[var(--color-muted)]">
                <th className="px-4 py-3 font-medium">Repo</th>
                <th className="px-4 py-3 font-medium">User</th>
                <th className="px-4 py-3 font-medium">Error</th>
                <th className="px-4 py-3 font-medium">When</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--color-border)]">
              {recentFailed.map((row) => {
                const errMsg =
                  row.job.error && typeof row.job.error === "object" && "message" in row.job.error
                    ? String((row.job.error as { message: unknown }).message)
                    : "—";
                return (
                  <tr key={row.job.id}>
                    <td className="px-4 py-3 font-mono text-[var(--color-foreground)]">
                      {row.repoFullName}
                    </td>
                    <td className="px-4 py-3 font-mono text-[var(--color-muted)]">
                      {row.login ?? "—"}
                    </td>
                    <td className="max-w-md truncate px-4 py-3 text-[var(--color-muted)]">
                      {errMsg}
                    </td>
                    <td className="px-4 py-3 text-[var(--color-muted)]">
                      {timeAgo(row.job.startedAt)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </section>

      <section className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)]">
        <header className="border-b border-[var(--color-border)] px-5 py-3">
          <h2 className="text-sm font-medium text-[var(--color-foreground)]">
            Top capacity this month
          </h2>
        </header>
        {topCapacityUsers.length === 0 ? (
          <div className="px-5 py-10 text-center text-sm text-[var(--color-muted)]">
            No usage yet this month.
          </div>
        ) : (
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[var(--color-border)] bg-[var(--color-background)]/40">
              <tr className="text-[11px] uppercase tracking-wider text-[var(--color-muted)]">
                <th className="px-4 py-3 font-medium">User</th>
                <th className="px-4 py-3 font-medium">Plan</th>
                <th className="px-4 py-3 font-medium">Cost</th>
                <th className="px-4 py-3 font-medium">% of cap</th>
                <th className="px-4 py-3 font-medium">Jobs</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--color-border)]">
              {topCapacityUsers.map((row) => {
                const limits = PLAN_LIMITS[row.plan];
                const pct =
                  limits.capacityUsd > 0
                    ? Math.round((row.costUsdAccumulated / limits.capacityUsd) * 100)
                    : 0;
                return (
                  <tr key={row.login}>
                    <td className="px-4 py-3 font-mono text-[var(--color-foreground)]">
                      {row.login}
                    </td>
                    <td className="px-4 py-3 text-[var(--color-muted)]">{row.plan}</td>
                    <td className="px-4 py-3 font-mono text-[var(--color-muted)]">
                      {formatCost(row.costUsdAccumulated)}
                    </td>
                    <td className="px-4 py-3 text-[var(--color-muted)]">{pct}%</td>
                    <td className="px-4 py-3 font-mono text-[var(--color-muted)]">
                      {formatTokens(row.jobsCount)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-3">
      <div className="text-[10px] uppercase tracking-wider text-[var(--color-muted)]">
        {label || " "}
      </div>
      <div className="mt-1 font-mono text-2xl text-[var(--color-foreground)]">{value}</div>
    </div>
  );
}
