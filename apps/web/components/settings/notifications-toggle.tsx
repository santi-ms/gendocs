"use client";

import { useState, useTransition } from "react";

import { cn } from "@/lib/utils";

/**
 * Settings toggle for the user's email notifications. Optimistic update
 * against PATCH /api/me/notifications, rolls back on failure.
 */
export function NotificationsToggle({
  initialEnabled,
  hasEmail,
}: {
  initialEnabled: boolean;
  hasEmail: boolean;
}) {
  const [enabled, setEnabled] = useState(initialEnabled);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const toggle = () => {
    if (!hasEmail || isPending) return;
    const next = !enabled;
    const previous = enabled;
    setEnabled(next);
    setError(null);
    startTransition(async () => {
      try {
        const res = await fetch("/api/me/notifications", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ enabled: next }),
        });
        if (!res.ok) {
          setEnabled(previous);
          const json = (await res.json().catch(() => ({}))) as { error?: string };
          setError(json.error ?? `Failed (${res.status})`);
        }
      } catch {
        setEnabled(previous);
        setError("Network error");
      }
    });
  };

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="text-sm font-medium text-[var(--color-foreground)]">
            Email me when a PR is opened
          </div>
          <p className="mt-0.5 text-xs text-[var(--color-muted)]">
            {hasEmail
              ? "Sent to your verified GitHub email."
              : "Reconnect with GitHub to grant email access."}
          </p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={enabled}
          onClick={toggle}
          disabled={!hasEmail || isPending}
          className={cn(
            "relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors",
            enabled
              ? "bg-[var(--color-accent)]"
              : "border border-[var(--color-border)] bg-[var(--color-surface-elevated)]",
            (!hasEmail || isPending) && "cursor-not-allowed opacity-60",
          )}
        >
          <span
            className={cn(
              "inline-block size-4 rounded-full bg-white transition-transform",
              enabled ? "translate-x-6" : "translate-x-1",
            )}
          />
        </button>
      </div>
      {error && <span className="text-[10px] text-[var(--color-danger)]">{error}</span>}
    </div>
  );
}
