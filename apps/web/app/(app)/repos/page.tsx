import Link from "next/link";
import type { Route } from "next";
import { ExternalLink, GitCommit, Plus } from "lucide-react";

import { AppTopbar } from "@/components/app-shell/app-topbar";
import { Button } from "@/components/ui/button";
import { StatusBadge, type RepoUiStatus } from "@/components/dashboard/status-badge";
import { requireUser } from "@/lib/auth";
import {
  claimOrphanInstallsForUser,
  listReposByUser,
} from "@/lib/db/repository";
import { type Job } from "@/lib/db/schema";
import { formatCost, shortSha, timeAgo } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function ReposPage() {
  const user = await requireUser();
  let rows = await listReposByUser(user.id);
  // Fallback claim for sessions that predate the auto-claim on login —
  // also covers the case where the user installed the App in another
  // browser tab and never went through the onboarding redirect.
  if (rows.length === 0) {
    const claimed = await claimOrphanInstallsForUser({
      userId: user.id,
      login: user.login,
    });
    if (claimed > 0) rows = await listReposByUser(user.id);
  }
  const installSlug = process.env.GITHUB_APP_SLUG ?? "gendocs-dev-santi-ms";
  const installUrl = `https://github.com/apps/${installSlug}/installations/new`;

  return (
    <>
      <AppTopbar crumbs={[{ label: "Repos" }]} />

      <main className="flex-1 px-4 pb-12 pt-20 sm:px-6 md:px-8">
        <div className="mx-auto max-w-[1200px]">
          <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <h1 className="text-2xl font-semibold tracking-tight text-[var(--color-foreground)]">
                Repos
              </h1>
              <p className="mt-1.5 text-sm text-[var(--color-muted)]">
                Repositories connected through the gendocs GitHub App. Status, last PR
                and last sync update as worker runs complete.
              </p>
            </div>
            <Button asChild variant="light" size="md" className="self-start sm:self-auto">
              <a href={installUrl}>
                <Plus className="size-4" />
                Connect repo
              </a>
            </Button>
          </div>

          {rows.length === 0 ? (
            <EmptyState installUrl={installUrl} />
          ) : (
            <>
              {/* Mobile: stacked cards */}
              <ul className="flex flex-col gap-3 md:hidden">
                {rows.map(({ repo, latestJob, latestSucceededJob }) => {
                  const [org, name] = repo.fullName.split("/");
                  const detailHref = `/repos/${org}/${name}` as Route;
                  return (
                    <li
                      key={repo.id}
                      className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <Link
                          href={detailHref}
                          className="min-w-0 flex-1 truncate font-mono text-sm text-[var(--color-foreground)] transition-colors hover:text-[var(--color-accent)]"
                        >
                          {repo.fullName}
                        </Link>
                        <StatusBadge status={uiStatusFor(latestJob)} />
                      </div>
                      <dl className="mt-3 flex flex-col gap-1.5 text-xs">
                        <div className="flex items-center justify-between gap-3">
                          <dt className="text-[var(--color-muted)]">Last PR</dt>
                          <dd className="min-w-0 truncate text-right">
                            {latestSucceededJob?.prUrl ? (
                              <a
                                href={latestSucceededJob.prUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 text-[var(--color-muted)] transition-colors hover:text-[var(--color-foreground)]"
                              >
                                #{latestSucceededJob.prNumber} ·{" "}
                                {timeAgo(latestSucceededJob.completedAt)}
                                <ExternalLink className="size-3" />
                              </a>
                            ) : (
                              <span className="text-[var(--color-muted-strong)]">—</span>
                            )}
                          </dd>
                        </div>
                        <div className="flex items-center justify-between gap-3">
                          <dt className="text-[var(--color-muted)]">Last sync</dt>
                          <dd className="min-w-0 truncate text-right">
                            {latestJob?.toSha ? (
                              <span className="inline-flex items-center gap-1.5 font-mono text-[var(--color-muted)]">
                                <GitCommit className="size-3" />
                                {shortSha(latestJob.toSha)}
                                <span className="text-[var(--color-muted-strong)]">
                                  · {timeAgo(latestJob.startedAt)}
                                </span>
                              </span>
                            ) : (
                              <span className="text-[var(--color-muted-strong)]">never synced</span>
                            )}
                          </dd>
                        </div>
                        <div className="flex items-center justify-between gap-3">
                          <dt className="text-[var(--color-muted)]">Cost</dt>
                          <dd className="font-mono text-[var(--color-muted)]">
                            {formatCost(latestSucceededJob?.costUsd)}
                          </dd>
                        </div>
                      </dl>
                    </li>
                  );
                })}
              </ul>

              {/* Desktop: table */}
              <div className="hidden overflow-hidden rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] md:block">
                <table className="w-full text-left">
                  <thead className="border-b border-[var(--color-border)] bg-[var(--color-background)]/40">
                    <tr className="text-[11px] uppercase tracking-wider text-[var(--color-muted)]">
                      <th className="w-[34%] px-4 py-3 font-medium">Repository</th>
                      <th className="w-[16%] px-4 py-3 font-medium">Status</th>
                      <th className="w-[20%] px-4 py-3 font-medium">Last PR</th>
                      <th className="w-[18%] px-4 py-3 font-medium">Last sync</th>
                      <th className="w-[12%] px-4 py-3 text-right font-medium">Cost</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--color-border)]">
                    {rows.map(({ repo, latestJob, latestSucceededJob }) => {
                      const [org, name] = repo.fullName.split("/");
                      const detailHref = `/repos/${org}/${name}` as Route;
                      const status = uiStatusFor(latestJob);
                      return (
                        <tr
                          key={repo.id}
                          className="group transition-colors hover:bg-[var(--color-surface-elevated)]/60"
                        >
                          <td className="px-4 py-3">
                            <Link
                              href={detailHref}
                              className="font-mono text-sm text-[var(--color-foreground)] transition-colors hover:text-[var(--color-accent)]"
                            >
                              {repo.fullName}
                            </Link>
                          </td>
                          <td className="px-4 py-3">
                            <StatusBadge status={status} />
                          </td>
                          <td className="px-4 py-3">
                            {latestSucceededJob?.prUrl ? (
                              <a
                                href={latestSucceededJob.prUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1.5 text-xs text-[var(--color-muted)] transition-colors hover:text-[var(--color-foreground)]"
                              >
                                #{latestSucceededJob.prNumber} ·{" "}
                                {timeAgo(latestSucceededJob.completedAt)}
                                <ExternalLink className="size-3" />
                              </a>
                            ) : (
                              <span className="text-xs text-[var(--color-muted-strong)]">—</span>
                            )}
                          </td>
                          <td className="px-4 py-3">
                            {latestJob?.toSha ? (
                              <span className="inline-flex items-center gap-1.5 font-mono text-xs text-[var(--color-muted)]">
                                <GitCommit className="size-3.5" />
                                {shortSha(latestJob.toSha)}
                                <span className="text-[var(--color-muted-strong)]">
                                  · {timeAgo(latestJob.startedAt)}
                                </span>
                              </span>
                            ) : (
                              <span className="text-xs text-[var(--color-muted-strong)]">
                                never synced
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3 text-right font-mono text-xs text-[var(--color-muted)]">
                            {formatCost(latestSucceededJob?.costUsd)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      </main>
    </>
  );
}

function EmptyState({ installUrl }: { installUrl: string }) {
  return (
    <div className="flex flex-col items-center gap-4 rounded-[var(--radius-md)] border border-dashed border-[var(--color-border)] bg-[var(--color-surface)]/40 px-6 py-16 text-center">
      <h2 className="text-base font-semibold text-[var(--color-foreground)]">
        No repos connected yet
      </h2>
      <p className="max-w-md text-sm text-[var(--color-muted)]">
        Install the gendocs GitHub App on a repository to get started. Once installed,
        we&apos;ll generate the first batch of docs and open a PR.
      </p>
      <Button asChild variant="light" size="md">
        <a href={installUrl}>
          <Plus className="size-4" />
          Install on GitHub
        </a>
      </Button>
    </div>
  );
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
