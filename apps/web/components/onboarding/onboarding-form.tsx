"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const LANGUAGE_OPTIONS = [
  { value: "auto", label: "Auto" },
  { value: "en", label: "English" },
  { value: "es", label: "Español" },
  { value: "pt", label: "Português" },
] as const;

type Language = (typeof LANGUAGE_OPTIONS)[number]["value"];

interface RepoRow {
  id: number;
  fullName: string;
  language: string;
}

interface Props {
  repos: RepoRow[];
}

export function OnboardingForm({ repos }: Props) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [choices, setChoices] = useState<Record<number, Language>>(() => {
    const init: Record<number, Language> = {};
    for (const r of repos) {
      init[r.id] = (r.language as Language) ?? "auto";
    }
    return init;
  });

  const setChoice = (id: number, value: Language) => {
    setChoices((prev) => ({ ...prev, [id]: value }));
  };

  const submit = () => {
    setError(null);
    startTransition(async () => {
      const payload = repos.map((r) => ({ repoId: r.id, language: choices[r.id] }));
      const res = await fetch("/api/onboarding/language", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ repos: payload }),
      });
      if (!res.ok) {
        const json = (await res.json().catch(() => ({}))) as { error?: string };
        setError(json.error ?? `Failed to save (${res.status})`);
        return;
      }
      router.push("/repos");
    });
  };

  return (
    <div>
      <ul className="divide-y divide-[var(--color-border)]">
        {repos.map((repo) => (
          <li
            key={repo.id}
            className="flex flex-col gap-3 px-6 py-4 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="font-mono text-sm text-[var(--color-foreground)]">
              {repo.fullName}
            </div>
            <LanguageSegmented
              value={choices[repo.id] ?? "auto"}
              onChange={(v) => setChoice(repo.id, v)}
            />
          </li>
        ))}
      </ul>

      {error && (
        <div className="border-t border-[var(--color-border)] bg-[var(--color-surface-elevated)] px-6 py-3 text-xs text-[#ff6b6b]">
          {error}
        </div>
      )}

      <div className="flex items-center justify-end gap-3 border-t border-[var(--color-border)] px-6 py-4">
        <Button onClick={submit} disabled={isPending} variant="primary" size="md">
          {isPending ? "Saving…" : "Save and continue"}
        </Button>
      </div>
    </div>
  );
}

function LanguageSegmented({
  value,
  onChange,
}: {
  value: Language;
  onChange: (v: Language) => void;
}) {
  return (
    <div className="inline-flex rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-background)] p-0.5">
      {LANGUAGE_OPTIONS.map((opt) => (
        <button
          key={opt.value}
          type="button"
          onClick={() => onChange(opt.value)}
          className={cn(
            "rounded-[var(--radius-sm)] px-3 py-1 text-xs font-medium transition-colors",
            value === opt.value
              ? "bg-[var(--color-surface-elevated)] text-[var(--color-foreground)]"
              : "text-[var(--color-muted)] hover:text-[var(--color-foreground)]",
          )}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}
