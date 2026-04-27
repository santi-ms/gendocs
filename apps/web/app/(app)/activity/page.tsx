import Link from "next/link";
import type { Route } from "next";
import {
  Activity as ActivityIcon,
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  Loader2,
  MinusCircle,
} from "lucide-react";

import { AppTopbar } from "@/components/app-shell/app-topbar";
import { requireUser } from "@/lib/auth";
import { listRecentJobsForUser } from "@/lib/db/repository";
import type { Job, JobStatus } from "@/lib/db/schema";
import { formatCost, formatTokens, shortSha, timeAgo } from "@/lib/format";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function ActivityPage() {
  const user = await requireUser();
  const rows = await listRecentJobsForUser(user.id, 50);

  return (
    <>
      <AppTopbar crumbs={[{ label: "Activity" }]} />

      <main className="flex-1 px-4 pb-12 pt-20 sm:px-6 md:px-8">
        <div className="mx-auto max-w-4xl">
          <div className="mb-8">
            <h1 className="text-2xl font-semibold tracking-tight text-[var(--color-foreground)]">
              Activity
            </h1>
            <p className="mt-1.5 text-sm text-[var(--color-muted)]">
              Every documentation job across your connected repositories.
            </p>
          </div>

          {rows.length === 0 ? (
            <EmptyState />
          ) : (
            <ul className="flex flex-col gap-3">
              {rows.map(({ job, repoFullName, org, name }) => (
                <ActivityRow
                  key={job.id}
                  job={job}
                  repoFullName={repoFullName}
                  detailHref={`/repos/${org}/${name}` as Route}
                />
              ))}
            </ul>
          )}
        </div>
      </main>
    </>
  );
}

function EmptyState() {
  return (
    <div className="flex flex-col items-center gap-3 rounded-[var(--radius-md)] border border-dashed border-[var(--color-border)] bg-[var(--color-surface)]/40 px-6 py-16 text-center">
      <div className="flex size-10 items-center justify-center rounded-full border border-[var(--color-border)] text-[var(--color-muted)]">
        <ActivityIcon className="size-4" />
      </div>
      <h2 className="text-base font-semibold text-[var(--color-foreground)]">
        No activity yet
      </h2>
      <p className="max-w-md text-sm text-[var(--color-muted)]">
        Once gendocs runs against a connected repo, the job history shows up here.
      </p>
    </div>
  );
}

function ActivityRow({
  job,
  repoFullName,
  detailHref,
}: {
  job: Job;
  repoFullName: string;
  detailHref: Route;
}) {
  const errorMessage =
    job.error && typeof job.error === "object" && "message" in job.error
      ? String((job.error as { message: unknown }).message)
      : null;
  const tone = job.status === "failed" ? "danger" : "muted";

  return (
    <li
      className={cn(
        "rounded-[var(--radius-md)] border bg-[var(--color-surface)] p-4",
        tone === "danger"
          ? "border-[var(--color-danger)]/30"
          : "border-[var(--color-border)]",
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          {jobIcon(job.status)}
          <div className="flex min-w-0 flex-col gap-0.5">
            <Link
              href={detailHref}
              className="truncate font-mono text-sm text-[var(--color-foreground)] transition-colors hover:text-[var(--color-accent)]"
            >
              {repoFullName}
            </Link>
            <div className="text-xs text-[var(--color-muted)]">
              <span className="font-medium capitalize text-[var(--color-foreground)]">
                {job.kind}
              </span>
              {" · "}
              {statusLabel(job.status)}
              {job.toSha && (
                <>
                  {" · "}
                  <span className="font-mono">
                    {job.fromSha ? `${shortSha(job.fromSha)} → ` : ""}
                    {shortSha(job.toSha)}
                  </span>
                </>
              )}
            </div>
          </div>
        </div>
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

      {(job.tokensUsed != null ||
        job.costUsd != null ||
        job.skipReason ||
        errorMessage) && (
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
      return <CheckCircle2 className="size-4 shrink-0 text-[var(--color-accent)]" />;
    case "failed":
      return <AlertCircle className="size-4 shrink-0 text-[var(--color-danger)]" />;
    case "running":
    case "queued":
      return <Loader2 className="size-4 shrink-0 animate-spin text-[var(--color-info)]" />;
    case "skipped":
      return <MinusCircle className="size-4 shrink-0 text-[var(--color-muted-strong)]" />;
    default:
      return <MinusCircle className="size-4 shrink-0 text-[var(--color-muted-strong)]" />;
  }
}

function statusLabel(status: JobStatus): string {
  return status[0]!.toUpperCase() + status.slice(1);
}
