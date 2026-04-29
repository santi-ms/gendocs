import { notFound } from "next/navigation";
import Link from "next/link";
import type { Route } from "next";
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  GitBranch,
  Loader2,
  MinusCircle,
} from "lucide-react";

import { AppTopbar } from "@/components/app-shell/app-topbar";
import { RepoActions } from "@/components/dashboard/repo-actions";
import { StatusBadge, type RepoUiStatus } from "@/components/dashboard/status-badge";
import { requireUser } from "@/lib/auth";
import { findRepoWithJobsForUser } from "@/lib/db/repository";
import { type Job, type JobStatus } from "@/lib/db/schema";
import { formatCost, formatTokens, shortSha, timeAgo } from "@/lib/format";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

interface Props {
  params: Promise<{ org: string; repo: string }>;
}

export default async function RepoDetailPage({ params }: Props) {
  const user = await requireUser();
  const { org, repo } = await params;
  const fullName = `${org}/${repo}`;
  const data = await findRepoWithJobsForUser(fullName, user.id);
  if (!data) notFound();
  const detailHrefFor = (jobId: number): Route =>
    `/repos/${org}/${repo}/jobs/${jobId}` as Route;

  const { repo: repoRow, jobs } = data;
  const latest = jobs[0] ?? null;
  const latestSucceeded = jobs.find((j) => j.status === "succeeded") ?? null;
  const githubUrl = `https://github.com/${repoRow.fullName}`;
  const status = uiStatusFor(latest);
  const languageLabel = languageDisplay(repoRow.language);

  return (
    <>
      <AppTopbar
        crumbs={[
          { label: "Repos", href: "/repos" },
          { label: repoRow.fullName, mono: true },
        ]}
      />

      <main className="flex-1 px-4 pb-12 pt-20 sm:px-6 md:px-8">
        <div className="mx-auto max-w-5xl">
          <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
              <h1 className="min-w-0 break-all font-mono text-xl font-semibold tracking-tight text-[var(--color-foreground)] sm:text-2xl">
                {repoRow.fullName}
              </h1>
              <a
                href={githubUrl}
                target="_blank"
                rel="noreferrer"
                aria-label="View on GitHub"
                className="text-[var(--color-muted)] transition-colors hover:text-[var(--color-foreground)]"
              >
                <ExternalLink className="size-4" />
              </a>
              <StatusBadge status={status} />
              {repoRow.pausedAt && (
                <span className="rounded-full border border-[var(--color-border)] bg-[var(--color-surface-elevated)] px-2 py-0.5 text-[10px] uppercase tracking-wider text-[var(--color-muted)]">
                  paused
                </span>
              )}
            </div>
            <RepoActions
              repoFullName={repoRow.fullName}
              alreadyRunning={latest?.status === "running" || latest?.status === "queued"}
              paused={repoRow.pausedAt !== null}
            />
          </div>

          <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Stat
              label="Default branch"
              value={
                <span className="inline-flex items-center gap-1.5 font-mono">
                  <GitBranch className="size-3.5" />
                  {repoRow.defaultBranch}
                </span>
              }
            />
            <Stat label="Language" value={languageLabel} />
            <Stat
              label="Last PR"
              value={
                latestSucceeded?.prUrl ? (
                  <a
                    href={latestSucceeded.prUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 transition-colors hover:text-[var(--color-foreground)]"
                  >
                    #{latestSucceeded.prNumber}
                    <ExternalLink className="size-3" />
                  </a>
                ) : (
                  "—"
                )
              }
            />
            <Stat
              label="Connected"
              value={timeAgo(repoRow.connectedAt)}
            />
          </div>

          <h2 className="mb-3 text-[11px] font-medium uppercase tracking-wider text-[var(--color-muted)]">
            Activity
          </h2>

          {jobs.length === 0 ? (
            <div className="rounded-[var(--radius-md)] border border-dashed border-[var(--color-border)] bg-[var(--color-surface)]/40 px-6 py-10 text-center text-sm text-[var(--color-muted)]">
              No jobs yet. The first run kicks off automatically right after install — give
              it a minute.
            </div>
          ) : (
            <ul className="flex flex-col gap-3">
              {jobs.map((job) => (
                <JobRow key={job.id} job={job} detailHref={detailHrefFor(job.id)} />
              ))}
            </ul>
          )}
        </div>
      </main>
    </>
  );
}

function Stat({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-3">
      <div className="text-[10px] uppercase tracking-wider text-[var(--color-muted)]">
        {label}
      </div>
      <div className="mt-1 text-sm text-[var(--color-foreground)]">{value}</div>
    </div>
  );
}

function JobRow({ job, detailHref }: { job: Job; detailHref: Route }) {
  const icon = jobIcon(job.status);
  const tone = jobTone(job.status);
  const errorMessage =
    job.error && typeof job.error === "object" && "message" in job.error
      ? String((job.error as { message: unknown }).message)
      : null;

  return (
    <li
      className={cn(
        "rounded-[var(--radius-md)] border bg-[var(--color-surface)] p-4 transition-colors hover:bg-[var(--color-surface-elevated)]/40",
        tone === "danger"
          ? "border-[var(--color-danger)]/30"
          : "border-[var(--color-border)]",
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <Link
          href={detailHref}
          className="flex min-w-0 flex-1 items-center gap-3 text-left"
        >
          {icon}
          <div className="flex min-w-0 flex-col gap-0.5">
            <div className="text-sm text-[var(--color-foreground)]">
              <span className="font-medium capitalize">{job.kind}</span>
              {" · "}
              <span className="text-[var(--color-muted)]">{statusLabel(job.status)}</span>
            </div>
            <div className="truncate font-mono text-xs text-[var(--color-muted)]">
              {job.fromSha ? `${shortSha(job.fromSha)} → ` : ""}
              {shortSha(job.toSha)}
            </div>
          </div>
        </Link>
        <div className="flex shrink-0 flex-col items-end gap-1 text-xs">
          <span className="text-[var(--color-muted)]">{timeAgo(job.startedAt)}</span>
          {job.prUrl && (
            <a
              href={job.prUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-[var(--color-accent)] hover:underline"
            >
              PR #{job.prNumber}
              <ExternalLink className="size-3" />
            </a>
          )}
        </div>
      </div>

      {(job.tokensUsed != null || job.costUsd != null || job.skipReason || errorMessage) && (
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-[var(--color-border)] pt-3 font-mono text-xs text-[var(--color-muted)]">
          {job.tokensUsed != null && <span>tokens: {formatTokens(job.tokensUsed)}</span>}
          {job.costUsd != null && <span>cost: {formatCost(job.costUsd)}</span>}
          {job.skipReason && (
            <span className="text-[var(--color-muted)]">skipped: {job.skipReason}</span>
          )}
          {errorMessage && (
            <span className="text-[var(--color-danger)]">{errorMessage}</span>
          )}
        </div>
      )}
    </li>
  );
}

function jobIcon(status: JobStatus) {
  switch (status) {
    case "succeeded":
      return <CheckCircle2 className="size-4 text-[var(--color-accent)]" />;
    case "failed":
      return <AlertCircle className="size-4 text-[var(--color-danger)]" />;
    case "running":
    case "queued":
      return <Loader2 className="size-4 animate-spin text-[var(--color-info)]" />;
    case "skipped":
      return <MinusCircle className="size-4 text-[var(--color-muted-strong)]" />;
    default:
      return <MinusCircle className="size-4 text-[var(--color-muted-strong)]" />;
  }
}

function jobTone(status: JobStatus): "ok" | "danger" | "muted" {
  if (status === "failed") return "danger";
  if (status === "running" || status === "queued") return "ok";
  return "muted";
}

function statusLabel(status: JobStatus): string {
  return status[0]!.toUpperCase() + status.slice(1);
}

function uiStatusFor(job: Job | null): RepoUiStatus {
  if (!job) return "pending";
  switch (job.status) {
    case "running":
    case "queued":
      return "generating";
    case "failed":
      return "error";
    case "succeeded":
    case "skipped":
      return "active";
    default:
      return "pending";
  }
}

function languageDisplay(lang: string): string {
  switch (lang) {
    case "auto":
      return "Auto";
    case "en":
      return "English";
    case "es":
      return "Español";
    case "pt":
      return "Português";
    default:
      return lang;
  }
}
