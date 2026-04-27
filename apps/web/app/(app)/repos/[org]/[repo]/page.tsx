import Link from "next/link";
import { notFound } from "next/navigation";
import type { Route } from "next";
import { ExternalLink, Pause, RefreshCw } from "lucide-react";

import { AppTopbar } from "@/components/app-shell/app-topbar";
import { JobCard } from "@/components/dashboard/job-card";
import { StatusBadge } from "@/components/dashboard/status-badge";
import { Button } from "@/components/ui/button";
import { REPOS, REPO_JOBS } from "@/lib/mock-data";
import { cn } from "@/lib/utils";

interface Props {
  params: Promise<{ org: string; repo: string }>;
}

const TABS = ["Activity", "Pull Requests", "Configuration", "Logs"] as const;
type Tab = (typeof TABS)[number];

export default async function RepoDetailPage({ params }: Props) {
  const { org, repo } = await params;
  const slug = `${org}/${repo}`;
  const repoData = REPOS.find((r) => r.slug === slug);
  if (!repoData) notFound();

  const jobs = REPO_JOBS[slug] ?? [];
  const activeTab: Tab = "Activity";

  return (
    <>
      <AppTopbar
        crumbs={[
          { label: "Repos", href: "/repos" },
          { label: slug, mono: true },
        ]}
      />

      <main className="flex-1 px-8 pb-12 pt-20">
        <div className="mx-auto max-w-5xl">
          {/* Header */}
          <div className="mb-6 flex items-start justify-between gap-4">
            <div className="flex items-center gap-3">
              <h1 className="font-mono text-2xl font-semibold tracking-tight text-[var(--color-foreground)]">
                {slug}
              </h1>
              <Link
                href="https://github.com"
                aria-label="View on GitHub"
                className="text-[var(--color-muted)] transition-colors hover:text-[var(--color-foreground)]"
              >
                <ExternalLink className="size-4" />
              </Link>
              <StatusBadge status={repoData.status} className="ml-1" />
            </div>
            <div className="flex items-center gap-2">
              <Button variant="secondary" size="sm">
                <Pause className="size-3.5" />
                Pause
              </Button>
              <Button variant="light" size="sm">
                <RefreshCw className="size-3.5" />
                Regenerate all
              </Button>
            </div>
          </div>

          {/* Tabs */}
          <div className="mb-8 flex gap-6 border-b border-[var(--color-border)]">
            {TABS.map((tab) => (
              <button
                key={tab}
                type="button"
                className={cn(
                  "-mb-px border-b-2 pb-2 text-[11px] font-medium uppercase tracking-wider transition-colors",
                  tab === activeTab
                    ? "border-[var(--color-accent)] text-[var(--color-foreground)]"
                    : "border-transparent text-[var(--color-muted)] hover:text-[var(--color-foreground)]",
                )}
              >
                {tab}
              </button>
            ))}
          </div>

          {/* Activity tab */}
          {activeTab === "Activity" && (
            <div className="relative ml-3 flex flex-col gap-4 border-l border-[var(--color-border)] pl-6">
              {jobs.map((job) => (
                <div key={job.id} className="relative">
                  <span
                    className={cn(
                      "absolute -left-[29px] top-5 size-2 rounded-full ring-[6px] ring-[var(--color-background)]",
                      job.outcome.kind === "failed"
                        ? "bg-[var(--color-danger)]"
                        : job.outcome.kind === "no-changes"
                          ? "bg-[var(--color-muted-strong)]"
                          : "bg-[var(--color-accent)]",
                    )}
                  />
                  <JobCard
                    job={job}
                    detailHref={`/repos/${org}/${repo}/jobs/${job.id}` as Route}
                  />
                </div>
              ))}

              <button
                type="button"
                className="mt-2 rounded-[var(--radius-md)] border border-dashed border-[var(--color-border)] bg-transparent py-3 text-xs uppercase tracking-wider text-[var(--color-muted)] transition-colors hover:border-[var(--color-border-strong)] hover:text-[var(--color-foreground)]"
              >
                Load historical jobs
              </button>
            </div>
          )}
        </div>
      </main>
    </>
  );
}
