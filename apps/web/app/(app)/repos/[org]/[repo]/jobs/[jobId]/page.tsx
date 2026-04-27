import { notFound } from "next/navigation";
import type { Route } from "next";
import { CalendarDays, GitCommit, Timer } from "lucide-react";

import { AppTopbar } from "@/components/app-shell/app-topbar";
import { LlmActivityTable } from "@/components/dashboard/llm-activity-table";
import { PipelineStepper } from "@/components/dashboard/pipeline-stepper";
import { RawEvents } from "@/components/dashboard/raw-events";
import { REPO_JOB_DETAIL } from "@/lib/mock-data";
import { cn } from "@/lib/utils";

interface Props {
  params: Promise<{ org: string; repo: string; jobId: string }>;
}

const STATUS_COPY = {
  completed: { label: "Completed", dot: "bg-[var(--color-accent)]" },
  running: { label: "Running", dot: "bg-[var(--color-info)] animate-pulse" },
  failed: { label: "Failed", dot: "bg-[var(--color-danger)]" },
} as const;

export default async function JobDetailPage({ params }: Props) {
  const { org, repo, jobId } = await params;
  const slug = `${org}/${repo}`;
  const job = REPO_JOB_DETAIL[slug]?.[jobId];
  if (!job) notFound();

  const status = STATUS_COPY[job.status];

  return (
    <>
      <AppTopbar
        crumbs={[
          { label: "Repos", href: "/repos" },
          { label: slug, href: `/repos/${org}/${repo}` as Route, mono: true },
          { label: `Job ${job.id}`, mono: true },
        ]}
      />

      <main className="flex-1 px-4 pb-12 pt-20 sm:px-6 md:px-8">
        <div className="mx-auto max-w-6xl">
          {/* Header */}
          <header className="mb-8">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
              <h1 className="font-mono text-xl font-semibold tracking-tight text-[var(--color-foreground)] sm:text-2xl">
                Job {job.id}
              </h1>
              <span className="inline-flex items-center gap-2 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-1">
                <span className={cn("size-1.5 rounded-full", status.dot)} />
                <span className="text-[11px] uppercase tracking-wider text-[var(--color-muted)]">
                  {status.label}
                </span>
              </span>
            </div>
            <div className="mt-3 flex flex-col gap-1.5 font-mono text-xs text-[var(--color-muted)] sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-5 sm:gap-y-1">
              <span className="inline-flex items-center gap-1.5">
                <CalendarDays className="size-3.5" />
                {job.startedAt}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Timer className="size-3.5" />
                {job.durationLabel}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <GitCommit className="size-3.5" />
                <span className="text-[var(--color-foreground)]">{job.triggerSha}</span>
              </span>
            </div>
          </header>

          {/* Two columns */}
          <div className="grid grid-cols-1 gap-8 xl:grid-cols-12">
            {/* Pipeline */}
            <aside className="xl:col-span-3">
              <div className="sticky top-20">
                <h2 className="mb-3 px-2 text-[11px] font-medium uppercase tracking-wider text-[var(--color-muted)]">
                  Pipeline steps
                </h2>
                <PipelineStepper steps={job.steps} />
              </div>
            </aside>

            {/* Detail panel */}
            <div className="xl:col-span-9 flex flex-col gap-6">
              <LlmActivityTable calls={job.llmCalls} />
              <RawEvents events={job.rawEvents} traceId={`req_${job.id}_gen`} />
            </div>
          </div>
        </div>
      </main>
    </>
  );
}
