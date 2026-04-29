"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Loader2, Pause, Play, RefreshCw } from "lucide-react";

import { Button } from "@/components/ui/button";

interface Props {
  repoFullName: string;
  alreadyRunning: boolean;
  paused: boolean;
}

/**
 * Repo-detail action cluster: Run now, Force rebuild, Pause/Resume.
 * Replaces the standalone RunNowButton — the three actions share a
 * pending state and error surface, so they live together.
 *
 * - Run now: incremental from last succeeded toSha.
 * - Force rebuild: regenerate every doc from scratch (sets fromSha=""
 *   in the body so the worker treats it as an init).
 * - Pause/Resume: toggle `repos.paused_at`. Paused repos skip jobs
 *   silently with `repo-paused` skipReason.
 */
export function RepoActions({ repoFullName, alreadyRunning, paused }: Props) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const post = (path: string, body?: object) =>
    startTransition(async () => {
      setError(null);
      const res = await fetch(`/api/repos/${repoFullName}${path}`, {
        method: "POST",
        headers: body ? { "Content-Type": "application/json" } : undefined,
        body: body ? JSON.stringify(body) : undefined,
      });
      if (!res.ok) {
        const json = (await res.json().catch(() => ({}))) as { error?: string };
        setError(json.error ?? `Failed (${res.status})`);
        return;
      }
      router.refresh();
    });

  const runDisabled = isPending || alreadyRunning || paused;

  return (
    <div className="flex flex-col items-end gap-1">
      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          variant="light"
          size="sm"
          onClick={() => post("/run")}
          disabled={runDisabled}
          title={
            paused
              ? "Resume the repo to run jobs"
              : alreadyRunning
                ? "A job is already running for this repo"
                : undefined
          }
        >
          {isPending ? (
            <>
              <Loader2 className="size-3.5 animate-spin" />
              Queuing…
            </>
          ) : (
            <>
              <Play className="size-3.5" />
              Run now
            </>
          )}
        </Button>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={() => post("/run", { fullRebuild: true })}
          disabled={runDisabled}
          title="Regenerate every doc from scratch"
        >
          <RefreshCw className="size-3.5" />
          Rebuild
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => post("/pause", { paused: !paused })}
          disabled={isPending}
        >
          {paused ? (
            <>
              <Play className="size-3.5" />
              Resume
            </>
          ) : (
            <>
              <Pause className="size-3.5" />
              Pause
            </>
          )}
        </Button>
      </div>
      {error && <span className="text-[11px] text-[var(--color-danger)]">{error}</span>}
    </div>
  );
}
