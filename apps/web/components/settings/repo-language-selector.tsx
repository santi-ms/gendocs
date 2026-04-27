"use client";

import { useState, useTransition } from "react";

import { cn } from "@/lib/utils";
import type { RepoLanguage } from "@/lib/db/schema";

const OPTIONS: { value: RepoLanguage; label: string }[] = [
  { value: "auto", label: "Auto" },
  { value: "en", label: "EN" },
  { value: "es", label: "ES" },
  { value: "pt", label: "PT" },
];

/**
 * Per-row language picker on the Settings → Repos table. Saves on click via
 * `PATCH /api/repos/[org]/[repo]/language`. Optimistic update; rolls back
 * (and surfaces a tiny inline error) if the request fails.
 */
export function RepoLanguageSelector({
  fullName,
  initial,
}: {
  fullName: string;
  initial: RepoLanguage;
}) {
  const [value, setValue] = useState<RepoLanguage>(initial);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const handle = (next: RepoLanguage) => {
    if (next === value || isPending) return;
    const previous = value;
    setValue(next);
    setError(null);
    startTransition(async () => {
      try {
        const res = await fetch(`/api/repos/${fullName}/language`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ language: next }),
        });
        if (!res.ok) {
          const body = (await res.json().catch(() => ({}))) as { error?: string };
          setValue(previous);
          setError(body.error ?? `Failed (${res.status})`);
        }
      } catch {
        setValue(previous);
        setError("Network error");
      }
    });
  };

  return (
    <div className="flex flex-col items-end gap-1">
      <div
        className={cn(
          "flex flex-wrap gap-0.5 self-start rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-background)] p-0.5 sm:self-end",
          isPending && "opacity-70",
        )}
        aria-busy={isPending}
      >
        {OPTIONS.map((opt) => (
          <button
            key={opt.value}
            type="button"
            onClick={() => handle(opt.value)}
            disabled={isPending}
            className={cn(
              "rounded-[var(--radius-sm)] px-2.5 py-1 text-xs font-medium transition-colors",
              value === opt.value
                ? "bg-[var(--color-surface-elevated)] text-[var(--color-foreground)]"
                : "text-[var(--color-muted)] hover:text-[var(--color-foreground)]",
            )}
          >
            {opt.label}
          </button>
        ))}
      </div>
      {error && <span className="text-[10px] text-[var(--color-danger)]">{error}</span>}
    </div>
  );
}
