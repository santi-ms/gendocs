"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Loader2, Play } from "lucide-react";

import { Button } from "@/components/ui/button";

interface Props {
  repoFullName: string;
  /**
   * When true, the button is disabled because the latest job is queued
   * or running. Server passes this so we don't have to fetch on mount.
   */
  alreadyRunning: boolean;
}

/**
 * Posts to /api/repos/[org]/[repo]/run, then refreshes the current
 * server-rendered page so the new job row + status appear without a full
 * reload.
 */
export function RunNowButton({ repoFullName, alreadyRunning }: Props) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const onClick = () => {
    setError(null);
    startTransition(async () => {
      const res = await fetch(`/api/repos/${repoFullName}/run`, {
        method: "POST",
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        setError(body.error ?? `Failed (${res.status})`);
        return;
      }
      router.refresh();
    });
  };

  const disabled = isPending || alreadyRunning;

  return (
    <div className="flex flex-col items-end gap-1">
      <Button
        type="button"
        variant="light"
        size="sm"
        onClick={onClick}
        disabled={disabled}
        title={alreadyRunning ? "A job is already running for this repo" : undefined}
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
      {error && (
        <span className="text-[11px] text-[var(--color-danger)]">{error}</span>
      )}
    </div>
  );
}
