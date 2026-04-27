import Link from "next/link";
import type { Route } from "next";
import {
  ChevronsUpDown,
  ExternalLink,
  Filter,
  GitCommit,
  MoreVertical,
  Plus,
  RefreshCw,
} from "lucide-react";

import { AppTopbar } from "@/components/app-shell/app-topbar";
import { Button } from "@/components/ui/button";
import { CoverageBar } from "@/components/dashboard/coverage-bar";
import { StatusBadge } from "@/components/dashboard/status-badge";
import { REPOS } from "@/lib/mock-data";
import { cn } from "@/lib/utils";

export default function ReposPage() {
  return (
    <>
      <AppTopbar crumbs={[{ label: "Repos" }]} />

      <main className="flex-1 px-8 pb-12 pt-20">
        <div className="mx-auto max-w-[1200px]">
          {/* Header */}
          <div className="mb-8 flex items-start justify-between">
            <div>
              <h1 className="text-2xl font-semibold tracking-tight text-[var(--color-foreground)]">
                Repos
              </h1>
              <p className="mt-1.5 text-sm text-[var(--color-muted)]">
                Manage and monitor documentation coverage across your connected repositories.
              </p>
            </div>
            <Button variant="light" size="md">
              <Plus className="size-4" />
              Connect repo
            </Button>
          </div>

          {/* Filter bar */}
          <div className="mb-4 flex items-center justify-between gap-4 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-2">
            <div className="flex flex-1 items-center gap-2">
              <div className="relative w-full max-w-sm">
                <Filter className="absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-[var(--color-muted)]" />
                <input
                  type="text"
                  placeholder="Filter by name, status, or SHA..."
                  className="h-8 w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-background)] pl-9 pr-3 text-sm text-[var(--color-foreground)] placeholder:text-[var(--color-muted-strong)] focus-visible:border-[var(--color-muted)] focus-visible:outline-none"
                />
              </div>
              <span className="h-4 w-px bg-[var(--color-border)]" />
              <FilterButton label="Status: All" />
              <FilterButton label="Sort: Last synced" />
            </div>
            <div className="flex items-center gap-2 pr-1">
              <span className="text-xs text-[var(--color-muted)]">{REPOS.length} repos</span>
              <button
                type="button"
                className="flex size-8 items-center justify-center rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-background)] text-[var(--color-muted)] transition-colors hover:text-[var(--color-foreground)]"
                aria-label="Refresh"
              >
                <RefreshCw className="size-3.5" />
              </button>
            </div>
          </div>

          {/* Table */}
          <div className="overflow-hidden rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)]">
            <table className="w-full text-left">
              <thead className="border-b border-[var(--color-border)] bg-[var(--color-background)]/40">
                <tr className="text-[11px] uppercase tracking-wider text-[var(--color-muted)]">
                  <th className="w-[28%] px-4 py-3 font-medium">Repository</th>
                  <th className="w-[15%] px-4 py-3 font-medium">Status</th>
                  <th className="w-[18%] px-4 py-3 font-medium">Last PR</th>
                  <th className="w-[20%] px-4 py-3 font-medium">Docs coverage</th>
                  <th className="w-[15%] px-4 py-3 font-medium">Last sync</th>
                  <th className="w-10 px-4 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-border)]">
                {REPOS.map((repo) => {
                  const [org, name] = repo.slug.split("/");
                  const detailHref = `/repos/${org}/${name}` as Route;
                  return (
                    <tr
                      key={repo.slug}
                      className={cn(
                        "group transition-colors hover:bg-[var(--color-surface-elevated)]/60",
                        repo.status === "paused" && "opacity-60",
                      )}
                    >
                      <td className="px-4 py-3">
                        <Link
                          href={detailHref}
                          className="font-mono text-sm text-[var(--color-foreground)] transition-colors hover:text-[var(--color-accent)]"
                        >
                          {repo.slug}
                        </Link>
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={repo.status} />
                      </td>
                      <td className="px-4 py-3">
                        {repo.lastPr ? (
                          <span className="inline-flex items-center gap-1.5 text-xs text-[var(--color-muted)]">
                            {repo.lastPr.ago}
                            <ExternalLink className="size-3 opacity-0 transition-opacity group-hover:opacity-100" />
                          </span>
                        ) : (
                          <span className="text-xs text-[var(--color-muted-strong)]">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <CoverageBar
                          value={repo.coverage}
                          known={repo.coverageKnown}
                          tone={
                            repo.status === "error"
                              ? "danger"
                              : repo.status === "paused"
                                ? "muted"
                                : "ok"
                          }
                        />
                      </td>
                      <td className="px-4 py-3">
                        <span className="inline-flex items-center gap-1.5 font-mono text-xs text-[var(--color-muted)]">
                          <GitCommit className="size-3.5" />
                          {repo.lastSyncSha}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          className="rounded p-1 text-[var(--color-muted)] transition-colors hover:bg-[var(--color-surface-elevated)] hover:text-[var(--color-foreground)]"
                          aria-label="Row actions"
                        >
                          <MoreVertical className="size-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </main>
    </>
  );
}

function FilterButton({ label }: { label: string }) {
  return (
    <button
      type="button"
      className="flex h-8 items-center gap-1 rounded-[var(--radius-sm)] px-3 text-xs text-[var(--color-muted)] transition-colors hover:bg-[var(--color-surface-elevated)] hover:text-[var(--color-foreground)]"
    >
      {label}
      <ChevronsUpDown className="size-3" />
    </button>
  );
}
