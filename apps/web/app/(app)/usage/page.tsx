import { AppTopbar } from "@/components/app-shell/app-topbar";
import { UsageChart } from "@/components/dashboard/usage-chart";
import { requireUser } from "@/lib/auth";
import { getUsageForUser } from "@/lib/db/repository";
import type { JobStatus } from "@/lib/db/schema";
import { formatCost, formatTokens, timeAgo } from "@/lib/format";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

const RANGE_DAYS = 30;

export default async function UsagePage() {
  const user = await requireUser();
  const snapshot = await getUsageForUser(user.id, RANGE_DAYS);

  const successRate =
    snapshot.totals.jobs > 0
      ? Math.round((snapshot.totals.succeededJobs / snapshot.totals.jobs) * 100)
      : 0;

  return (
    <>
      <AppTopbar crumbs={[{ label: "Usage" }]} />

      <main className="flex-1 px-4 pb-12 pt-20 sm:px-6 md:px-8">
        <div className="mx-auto max-w-[1200px]">
          <div className="mb-8">
            <h1 className="text-2xl font-semibold tracking-tight text-[var(--color-foreground)]">
              Usage
            </h1>
            <p className="mt-1.5 text-sm text-[var(--color-muted)]">
              Token consumption and job activity over the last {RANGE_DAYS} days.
            </p>
          </div>

          {/* Metric cards */}
          <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Metric label="Jobs run" value={snapshot.totals.jobs.toLocaleString()} />
            <Metric label="Tokens used" value={formatTokens(snapshot.totals.tokens)} />
            <Metric label="Cost" value={formatCost(snapshot.totals.cost)} />
            <Metric
              label="Success rate"
              value={snapshot.totals.jobs > 0 ? `${successRate}%` : "—"}
              hint={
                snapshot.totals.failedJobs > 0
                  ? `${snapshot.totals.failedJobs} failed`
                  : undefined
              }
            />
          </div>

          {/* Chart */}
          <div className="mb-6 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)]">
            <header className="flex items-center justify-between border-b border-[var(--color-border)] px-4 py-3">
              <span className="text-[11px] font-medium uppercase tracking-wider text-[var(--color-muted)]">
                Daily token usage
              </span>
              <span className="text-xs text-[var(--color-muted)]">
                Last {RANGE_DAYS} days
              </span>
            </header>
            <div className="p-4">
              <UsageChart values={snapshot.daily.map((d) => d.tokens)} />
            </div>
          </div>

          {/* Breakdown */}
          <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)]">
            <header className="border-b border-[var(--color-border)] px-4 py-3">
              <span className="text-[11px] font-medium uppercase tracking-wider text-[var(--color-muted)]">
                Breakdown by repo
              </span>
            </header>

            {snapshot.breakdown.length === 0 ? (
              <div className="px-4 py-10 text-center text-sm text-[var(--color-muted)]">
                No jobs in the last {RANGE_DAYS} days yet.
              </div>
            ) : (
              <>
                {/* Mobile cards */}
                <ul className="divide-y divide-[var(--color-border)] md:hidden">
                  {snapshot.breakdown.map((row) => (
                    <BreakdownCard key={row.repoFullName} row={row} />
                  ))}
                </ul>

                {/* Desktop table */}
                <div className="hidden md:block">
                  <table className="w-full text-left">
                    <thead>
                      <tr className="border-b border-[var(--color-border)] text-[11px] uppercase tracking-wider text-[var(--color-muted)]">
                        <th className="px-4 py-2.5 font-medium">Repo</th>
                        <th className="px-4 py-2.5 text-right font-medium">Jobs</th>
                        <th className="px-4 py-2.5 text-right font-medium">Tokens</th>
                        <th className="px-4 py-2.5 text-right font-medium">Cost</th>
                        <th className="px-4 py-2.5 text-right font-medium">Last run</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--color-border)]">
                      {snapshot.breakdown.map((row) => (
                        <BreakdownRow key={row.repoFullName} row={row} />
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
        </div>
      </main>
    </>
  );
}

interface BreakdownRowData {
  repoFullName: string;
  jobs: number;
  tokens: number;
  cost: number;
  lastRunAt: Date | null;
  lastRunStatus: JobStatus | null;
}

function BreakdownRow({ row }: { row: BreakdownRowData }) {
  return (
    <tr className="transition-colors hover:bg-[var(--color-surface-elevated)]/60">
      <td className="px-4 py-3 font-mono text-sm text-[var(--color-foreground)]">
        {row.repoFullName}
      </td>
      <td className="px-4 py-3 text-right font-mono text-sm text-[var(--color-muted)]">
        {row.jobs}
      </td>
      <td className="px-4 py-3 text-right font-mono text-sm text-[var(--color-muted)]">
        {formatTokens(row.tokens)}
      </td>
      <td className="px-4 py-3 text-right font-mono text-sm text-[var(--color-muted)]">
        {formatCost(row.cost)}
      </td>
      <td className="px-4 py-3 text-right">
        <LastRunCell row={row} />
      </td>
    </tr>
  );
}

function BreakdownCard({ row }: { row: BreakdownRowData }) {
  return (
    <li className="flex flex-col gap-2 px-4 py-3">
      <div className="flex items-center justify-between gap-3">
        <span className="min-w-0 truncate font-mono text-sm text-[var(--color-foreground)]">
          {row.repoFullName}
        </span>
        <LastRunCell row={row} />
      </div>
      <dl className="grid grid-cols-3 gap-2 text-xs">
        <div>
          <dt className="text-[10px] uppercase tracking-wider text-[var(--color-muted)]">Jobs</dt>
          <dd className="font-mono text-[var(--color-foreground)]">{row.jobs}</dd>
        </div>
        <div>
          <dt className="text-[10px] uppercase tracking-wider text-[var(--color-muted)]">
            Tokens
          </dt>
          <dd className="font-mono text-[var(--color-foreground)]">
            {formatTokens(row.tokens)}
          </dd>
        </div>
        <div>
          <dt className="text-[10px] uppercase tracking-wider text-[var(--color-muted)]">Cost</dt>
          <dd className="font-mono text-[var(--color-foreground)]">{formatCost(row.cost)}</dd>
        </div>
      </dl>
    </li>
  );
}

function LastRunCell({ row }: { row: BreakdownRowData }) {
  const dotClass = row.lastRunStatus
    ? row.lastRunStatus === "succeeded"
      ? "bg-[var(--color-accent)]"
      : row.lastRunStatus === "failed"
        ? "bg-[var(--color-danger)]"
        : "bg-[var(--color-muted-strong)]"
    : "bg-[var(--color-muted-strong)]";
  return (
    <span className="inline-flex items-center justify-end gap-2 text-xs text-[var(--color-muted)]">
      <span className={cn("size-1.5 rounded-full", dotClass)} />
      <span className={cn(row.lastRunStatus === "failed" && "text-[var(--color-danger)]")}>
        {row.lastRunAt ? timeAgo(row.lastRunAt) : "—"}
      </span>
    </span>
  );
}

function Metric({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
      <div className="text-[11px] font-medium uppercase tracking-wider text-[var(--color-muted)]">
        {label}
      </div>
      <div className="mt-3 font-mono text-2xl font-semibold tracking-tight text-[var(--color-foreground)]">
        {value}
      </div>
      {hint && <div className="mt-0.5 text-xs text-[var(--color-muted)]">{hint}</div>}
    </div>
  );
}
