"use client";

import { useState } from "react";

import { AppTopbar } from "@/components/app-shell/app-topbar";
import { MetricCard } from "@/components/dashboard/metric-card";
import { UsageChart } from "@/components/dashboard/usage-chart";
import { cn } from "@/lib/utils";
import {
  USAGE_BREAKDOWN,
  USAGE_DAILY_TOKENS,
  USAGE_METRICS,
  type UsageBreakdownRow,
} from "@/lib/mock-data";

const RANGES = ["7d", "30d", "90d", "Custom"] as const;
type Range = (typeof RANGES)[number];

export default function UsagePage() {
  const [range, setRange] = useState<Range>("30d");

  // Slice the same series for shorter ranges (visual only).
  const visibleSeries = (() => {
    if (range === "7d") return USAGE_DAILY_TOKENS.slice(-7);
    if (range === "30d") return USAGE_DAILY_TOKENS;
    return USAGE_DAILY_TOKENS; // 90d and Custom reuse the 30 we have for now
  })();

  return (
    <>
      <AppTopbar crumbs={[{ label: "Usage" }]} />

      <main className="flex-1 px-4 pb-12 pt-20 sm:px-6 md:px-8">
        <div className="mx-auto max-w-[1200px]">
          {/* Header + range selector */}
          <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <h1 className="text-2xl font-semibold tracking-tight text-[var(--color-foreground)]">
                Usage
              </h1>
              <p className="mt-1.5 text-sm text-[var(--color-muted)]">
                Monitor your token consumption and job activity.
              </p>
            </div>
            <div className="flex shrink-0 self-start rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] p-0.5 sm:self-auto">
              {RANGES.map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setRange(r)}
                  className={cn(
                    "rounded-[var(--radius-sm)] px-3 py-1 text-xs font-medium transition-colors",
                    range === r
                      ? "bg-[var(--color-surface-elevated)] text-[var(--color-foreground)]"
                      : "text-[var(--color-muted)] hover:text-[var(--color-foreground)]",
                  )}
                >
                  {r}
                </button>
              ))}
            </div>
          </div>

          {/* Metric cards */}
          <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {USAGE_METRICS.map((m) => (
              <MetricCard key={m.label} {...m} />
            ))}
          </div>

          {/* Chart */}
          <div className="mb-6 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)]">
            <header className="flex items-center justify-between border-b border-[var(--color-border)] px-4 py-3">
              <span className="text-[11px] font-medium uppercase tracking-wider text-[var(--color-muted)]">
                Daily token usage
              </span>
              <span className="text-xs text-[var(--color-muted)]">
                {range === "7d" ? "Last 7 days" : "Last 30 days"}
              </span>
            </header>
            <div className="p-4">
              <UsageChart values={visibleSeries} />
            </div>
          </div>

          {/* Breakdown */}
          <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)]">
            <header className="border-b border-[var(--color-border)] px-4 py-3">
              <span className="text-[11px] font-medium uppercase tracking-wider text-[var(--color-muted)]">
                Breakdown by repo
              </span>
            </header>

            {/* Mobile: stacked cards */}
            <ul className="divide-y divide-[var(--color-border)] md:hidden">
              {USAGE_BREAKDOWN.map((row) => (
                <BreakdownCard key={row.repo} row={row} />
              ))}
            </ul>

            {/* Desktop: table */}
            <div className="hidden overflow-hidden md:block">
              <table className="w-full text-left">
                <thead>
                  <tr className="border-b border-[var(--color-border)] text-[11px] uppercase tracking-wider text-[var(--color-muted)]">
                    <th className="px-4 py-2.5 font-medium">Repo</th>
                    <th className="px-4 py-2.5 text-right font-medium">Tokens used</th>
                    <th className="px-4 py-2.5 text-right font-medium">Jobs run</th>
                    <th className="px-4 py-2.5 text-right font-medium">Avg cost / job</th>
                    <th className="px-4 py-2.5 text-right font-medium">Last run</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--color-border)]">
                  {USAGE_BREAKDOWN.map((row) => (
                    <BreakdownRow key={row.repo} row={row} />
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </main>
    </>
  );
}

function BreakdownRow({ row }: { row: UsageBreakdownRow }) {
  return (
    <tr className="transition-colors hover:bg-[var(--color-surface-elevated)]/60">
      <td className="px-4 py-3 font-mono text-sm text-[var(--color-foreground)]">{row.repo}</td>
      <td className="px-4 py-3 text-right font-mono text-sm text-[var(--color-muted)]">
        {row.tokens}
      </td>
      <td className="px-4 py-3 text-right font-mono text-sm text-[var(--color-muted)]">
        {row.jobs}
      </td>
      <td className="px-4 py-3 text-right font-mono text-sm text-[var(--color-muted)]">
        {row.avgCost}
      </td>
      <td className="px-4 py-3 text-right">
        <span className="inline-flex items-center justify-end gap-2 text-xs text-[var(--color-muted)]">
          <span
            className={cn(
              "size-1.5 rounded-full",
              row.lastRunStatus === "ok" && "bg-[var(--color-accent)]",
              row.lastRunStatus === "failed" && "bg-[var(--color-danger)]",
              row.lastRunStatus === "muted" && "bg-[var(--color-muted-strong)]",
            )}
          />
          <span className={cn(row.lastRunStatus === "failed" && "text-[var(--color-danger)]")}>
            {row.lastRun}
          </span>
        </span>
      </td>
    </tr>
  );
}

function BreakdownCard({ row }: { row: UsageBreakdownRow }) {
  return (
    <li className="flex flex-col gap-2 px-4 py-3">
      <div className="flex items-center justify-between gap-3">
        <span className="min-w-0 truncate font-mono text-sm text-[var(--color-foreground)]">
          {row.repo}
        </span>
        <span className="inline-flex items-center gap-1.5 text-xs text-[var(--color-muted)]">
          <span
            className={cn(
              "size-1.5 rounded-full",
              row.lastRunStatus === "ok" && "bg-[var(--color-accent)]",
              row.lastRunStatus === "failed" && "bg-[var(--color-danger)]",
              row.lastRunStatus === "muted" && "bg-[var(--color-muted-strong)]",
            )}
          />
          <span className={cn(row.lastRunStatus === "failed" && "text-[var(--color-danger)]")}>
            {row.lastRun}
          </span>
        </span>
      </div>
      <dl className="grid grid-cols-3 gap-2 text-xs">
        <div>
          <dt className="text-[10px] uppercase tracking-wider text-[var(--color-muted)]">Tokens</dt>
          <dd className="font-mono text-[var(--color-foreground)]">{row.tokens}</dd>
        </div>
        <div>
          <dt className="text-[10px] uppercase tracking-wider text-[var(--color-muted)]">Jobs</dt>
          <dd className="font-mono text-[var(--color-foreground)]">{row.jobs}</dd>
        </div>
        <div>
          <dt className="text-[10px] uppercase tracking-wider text-[var(--color-muted)]">Avg cost</dt>
          <dd className="font-mono text-[var(--color-foreground)]">{row.avgCost}</dd>
        </div>
      </dl>
    </li>
  );
}
