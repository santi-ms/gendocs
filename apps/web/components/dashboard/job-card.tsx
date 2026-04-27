import Link from "next/link";
import type { Route } from "next";
import { ArrowRight, Coins, GitBranch, Timer, TriangleAlert } from "lucide-react";

import { JobMiniStepper } from "@/components/dashboard/job-mini-stepper";
import { cn } from "@/lib/utils";
import type { JobSummary } from "@/lib/mock-data";

export function JobCard({ job, detailHref }: { job: JobSummary; detailHref: Route }) {
  const failed = job.outcome.kind === "failed";
  return (
    <Link
      href={detailHref}
      className={cn(
        "block rounded-[var(--radius-md)] border bg-[var(--color-surface)] p-4 transition-colors",
        failed
          ? "border-[var(--color-danger)]/30 hover:border-[var(--color-danger)]/60"
          : "border-[var(--color-border)] hover:border-[var(--color-border-strong)]",
      )}
    >
      {/* Header */}
      <div className="mb-3 flex items-start justify-between gap-4">
        <div className="flex items-center gap-2">
          <span className="rounded-[var(--radius-sm)] bg-[var(--color-surface-elevated)] px-1.5 py-0.5 font-mono text-xs text-[var(--color-foreground)]">
            {job.triggerSha}
          </span>
          <span className="text-sm text-[var(--color-foreground)]">{job.triggerMessage}</span>
        </div>
        <span className="shrink-0 text-xs text-[var(--color-muted)]">{job.ago}</span>
      </div>

      {/* Mini stepper */}
      <JobMiniStepper segments={job.segments} className="mb-3 max-w-md" />

      {/* Outcome + metrics */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--color-border)] pt-3">
        <div className="flex items-center gap-2 text-xs">
          {job.outcome.kind === "pr" && (
            <span className="inline-flex items-center gap-1.5 text-[var(--color-accent)]">
              <GitBranch className="size-3.5" />
              PR #{job.outcome.number} automatically opened
              <ArrowRight className="size-3 opacity-0 transition-opacity group-hover:opacity-100" />
            </span>
          )}
          {job.outcome.kind === "no-changes" && (
            <span className="text-[var(--color-muted)]">No doc changes needed</span>
          )}
          {job.outcome.kind === "failed" && (
            <span className="inline-flex items-center gap-1.5 text-[var(--color-danger)]">
              <TriangleAlert className="size-3.5" />
              {job.outcome.reason}
            </span>
          )}
        </div>
        <div className="flex items-center gap-4 font-mono text-xs text-[var(--color-muted)]">
          <span className="inline-flex items-center gap-1" title="Duration">
            <Timer className="size-3.5" /> {job.durationLabel}
          </span>
          <span className="inline-flex items-center gap-1" title="Tokens used">
            <span className="text-[10px]">∑</span> {job.tokensLabel}
          </span>
          <span className="inline-flex items-center gap-1" title="Estimated cost">
            <Coins className="size-3.5" /> {job.costLabel}
          </span>
        </div>
      </div>
    </Link>
  );
}
