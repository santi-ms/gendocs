import { notFound } from "next/navigation";
import type { Route } from "next";
import {
  AlertCircle,
  CalendarDays,
  CheckCircle2,
  ExternalLink,
  GitCommit,
  Loader2,
  MinusCircle,
  Timer,
} from "lucide-react";

import { AppTopbar } from "@/components/app-shell/app-topbar";
import { requireUser } from "@/lib/auth";
import { findJobForUser } from "@/lib/db/repository";
import type { JobStatus } from "@/lib/db/schema";
import { formatCost, formatTokens, shortSha, timeAgo } from "@/lib/format";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

interface Props {
  params: Promise<{ org: string; repo: string; jobId: string }>;
}

export default async function JobDetailPage({ params }: Props) {
  const user = await requireUser();
  const { org, repo, jobId } = await params;

  const id = Number(jobId);
  if (!Number.isInteger(id) || id <= 0) notFound();

  const fullName = `${org}/${repo}`;
  const data = await findJobForUser({ jobId: id, fullName, userId: user.id });
  if (!data) notFound();

  const { job } = data;

  const errorMessage =
    job.error && typeof job.error === "object" && "message" in job.error
      ? String((job.error as { message: unknown }).message)
      : null;
  const errorStack =
    job.error && typeof job.error === "object" && "stack" in job.error
      ? String((job.error as { stack: unknown }).stack)
      : null;

  const durationMs =
    job.completedAt && job.startedAt
      ? job.completedAt.getTime() - job.startedAt.getTime()
      : null;

  return (
    <>
      <AppTopbar
        crumbs={[
          { label: "Repos", href: "/repos" },
          { label: fullName, href: `/repos/${org}/${repo}` as Route, mono: true },
          { label: `Job ${job.id}`, mono: true },
        ]}
      />

      <main className="flex-1 px-4 pb-12 pt-20 sm:px-6 md:px-8">
        <div className="mx-auto max-w-4xl">
          {/* Header */}
          <header className="mb-8">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
              <h1 className="font-mono text-xl font-semibold tracking-tight text-[var(--color-foreground)] sm:text-2xl">
                Job {job.id}
              </h1>
              <StatusPill status={job.status} />
              <span className="rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-1 text-[11px] uppercase tracking-wider text-[var(--color-muted)]">
                {job.kind}
              </span>
            </div>
            <div className="mt-3 flex flex-col gap-1.5 font-mono text-xs text-[var(--color-muted)] sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-5 sm:gap-y-1">
              <span className="inline-flex items-center gap-1.5">
                <CalendarDays className="size-3.5" />
                Started {timeAgo(job.startedAt)}
              </span>
              {durationMs != null && (
                <span className="inline-flex items-center gap-1.5">
                  <Timer className="size-3.5" />
                  {formatDuration(durationMs)}
                </span>
              )}
              {job.toSha && (
                <span className="inline-flex items-center gap-1.5">
                  <GitCommit className="size-3.5" />
                  <span className="text-[var(--color-foreground)]">
                    {job.fromSha ? `${shortSha(job.fromSha)} → ` : ""}
                    {shortSha(job.toSha)}
                  </span>
                </span>
              )}
            </div>
          </header>

          {/* Stats */}
          <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Stat label="Tokens" value={formatTokens(job.tokensUsed)} />
            <Stat
              label="Cache read"
              value={
                job.cacheReadTokens != null && job.tokensUsed != null && job.tokensUsed > 0
                  ? `${Math.round(((job.cacheReadTokens ?? 0) / job.tokensUsed) * 100)}%`
                  : "—"
              }
              hint={
                job.cacheReadTokens != null
                  ? formatTokens(job.cacheReadTokens)
                  : undefined
              }
            />
            <Stat label="Cost" value={formatCost(job.costUsd)} />
            <Stat
              label="Completed"
              value={job.completedAt ? timeAgo(job.completedAt) : "—"}
            />
          </div>

          {/* PR link */}
          {job.prUrl && (
            <a
              href={job.prUrl}
              target="_blank"
              rel="noreferrer"
              className="mb-6 flex items-center justify-between gap-3 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-3 transition-colors hover:bg-[var(--color-surface-elevated)]/60"
            >
              <div className="flex min-w-0 items-center gap-3">
                <CheckCircle2 className="size-4 shrink-0 text-[var(--color-accent)]" />
                <span className="min-w-0 truncate text-sm text-[var(--color-foreground)]">
                  Pull request <span className="font-mono">#{job.prNumber}</span>
                </span>
              </div>
              <ExternalLink className="size-4 shrink-0 text-[var(--color-muted)]" />
            </a>
          )}

          {/* Skip reason */}
          {job.status === "skipped" && job.skipReason && (
            <div className="mb-6 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
              <div className="text-[11px] font-medium uppercase tracking-wider text-[var(--color-muted)]">
                Skip reason
              </div>
              <p className="mt-2 text-sm text-[var(--color-foreground)]">
                {humanSkipReason(job.skipReason)}
              </p>
            </div>
          )}

          {/* Error */}
          {errorMessage && (
            <div className="mb-6 rounded-[var(--radius-md)] border border-[var(--color-danger)]/40 bg-[var(--color-surface)] p-4">
              <div className="flex items-center gap-2 text-[var(--color-danger)]">
                <AlertCircle className="size-4" />
                <span className="text-sm font-semibold">Job failed</span>
              </div>
              <p className="mt-2 text-sm text-[var(--color-foreground)]">{errorMessage}</p>
              {errorStack && (
                <details className="mt-3">
                  <summary className="cursor-pointer text-xs text-[var(--color-muted)] hover:text-[var(--color-foreground)]">
                    Stack trace
                  </summary>
                  <pre className="mt-2 max-h-64 overflow-auto rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-background)] p-3 font-mono text-[11px] leading-relaxed text-[var(--color-muted)]">
                    {errorStack}
                  </pre>
                </details>
              )}
            </div>
          )}

          {/* Inngest run pointer for debugging */}
          <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4 text-xs text-[var(--color-muted)]">
            <div className="text-[11px] font-medium uppercase tracking-wider">
              Run reference
            </div>
            <div className="mt-2 font-mono">{job.inngestRunId}</div>
          </div>
        </div>
      </main>
    </>
  );
}

function StatusPill({ status }: { status: JobStatus }) {
  return (
    <span className="inline-flex items-center gap-2 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-1">
      {statusIcon(status)}
      <span className="text-[11px] uppercase tracking-wider text-[var(--color-muted)]">
        {statusLabel(status)}
      </span>
    </span>
  );
}

function statusIcon(status: JobStatus) {
  switch (status) {
    case "succeeded":
      return <CheckCircle2 className="size-3.5 text-[var(--color-accent)]" />;
    case "failed":
      return <AlertCircle className="size-3.5 text-[var(--color-danger)]" />;
    case "running":
    case "queued":
      return <Loader2 className="size-3.5 animate-spin text-[var(--color-info)]" />;
    case "skipped":
      return <MinusCircle className="size-3.5 text-[var(--color-muted-strong)]" />;
    default:
      return <MinusCircle className="size-3.5 text-[var(--color-muted-strong)]" />;
  }
}

function statusLabel(status: JobStatus): string {
  return status[0]!.toUpperCase() + status.slice(1);
}

/**
 * Map raw skip reasons (set by the worker) to user-friendly explanations.
 * Falls back to the raw string for unknown reasons so future codes still
 * render without a code change.
 */
function humanSkipReason(reason: string): string {
  switch (reason) {
    case "no-doc-changes":
      return "No documentation changes were needed for this commit.";
    case "over-capacity":
      return "You hit your monthly capacity limit. New jobs resume on the 1st of next month, or upgrade your plan.";
    case "over-repo-limit":
      return "This repo is over your plan's repo limit. Upgrade to enable it, or disconnect another repo.";
    case "repo-paused":
      return "This repo is paused. Resume it from the repo page to start running again.";
    default:
      return reason;
  }
}

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-3">
      <div className="text-[10px] uppercase tracking-wider text-[var(--color-muted)]">
        {label}
      </div>
      <div className="mt-1 font-mono text-sm text-[var(--color-foreground)]">{value}</div>
      {hint && (
        <div className="mt-0.5 font-mono text-[10px] text-[var(--color-muted)]">{hint}</div>
      )}
    </div>
  );
}

function formatDuration(ms: number): string {
  if (ms < 1000) return `${ms}ms`;
  const sec = Math.round(ms / 1000);
  if (sec < 60) return `${sec}s`;
  const min = Math.floor(sec / 60);
  const rem = sec % 60;
  return rem === 0 ? `${min}m` : `${min}m ${rem}s`;
}
