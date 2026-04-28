"use client";

import { useState, useTransition } from "react";

import { DOC_PROFILE_LABELS } from "@/lib/plans";
import type { DocProfile } from "@/lib/db/schema";
import { cn } from "@/lib/utils";

const ALL_PROFILES: DocProfile[] = ["minimal", "basic", "standard", "detailed"];

/**
 * Per-repo doc-profile picker. Mirrors RepoLanguageSelector — optimistic
 * update, PATCH on click, rollback on error. Profiles disallowed by the
 * caller's plan render greyed-out with a "Plan" tag.
 */
export function RepoProfileSelector({
  fullName,
  initial,
  allowedProfiles,
}: {
  fullName: string;
  initial: DocProfile;
  allowedProfiles: readonly DocProfile[];
}) {
  const [value, setValue] = useState<DocProfile>(initial);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const handle = (next: DocProfile) => {
    if (next === value || isPending) return;
    if (!allowedProfiles.includes(next)) return;
    const previous = value;
    setValue(next);
    setError(null);
    startTransition(async () => {
      try {
        const res = await fetch(`/api/repos/${fullName}/profile`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ docProfile: next }),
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
    <div className="flex flex-col gap-1">
      <div
        className={cn(
          "flex flex-wrap gap-0.5 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-background)] p-0.5",
          isPending && "opacity-70",
        )}
        aria-busy={isPending}
      >
        {ALL_PROFILES.map((p) => {
          const allowed = allowedProfiles.includes(p);
          const active = value === p;
          return (
            <button
              key={p}
              type="button"
              onClick={() => handle(p)}
              disabled={isPending || !allowed}
              title={
                allowed
                  ? DOC_PROFILE_LABELS[p].hint
                  : `${DOC_PROFILE_LABELS[p].label} requires a paid plan`
              }
              className={cn(
                "rounded-[var(--radius-sm)] px-2.5 py-1 text-xs font-medium transition-colors",
                active
                  ? "bg-[var(--color-surface-elevated)] text-[var(--color-foreground)]"
                  : allowed
                    ? "text-[var(--color-muted)] hover:text-[var(--color-foreground)]"
                    : "cursor-not-allowed text-[var(--color-muted-strong)]",
              )}
            >
              {DOC_PROFILE_LABELS[p].label}
              {!allowed && (
                <span className="ml-1 text-[9px] uppercase tracking-wider opacity-70">
                  Pro
                </span>
              )}
            </button>
          );
        })}
      </div>
      {error && <span className="text-[10px] text-[var(--color-danger)]">{error}</span>}
    </div>
  );
}
