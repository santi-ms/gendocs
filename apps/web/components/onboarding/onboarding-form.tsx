"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { RefreshCw } from "lucide-react";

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

interface InitialReady {
  ready: true;
  accountLogin: string;
  repos: RepoRow[];
}

interface InitialPending {
  ready: false;
  installationId: number;
}

type Props = InitialReady | InitialPending;

const POLL_INTERVAL_MS = 1500;
/** Stop polling after ~30s — at that point something is genuinely wrong. */
const MAX_POLL_ATTEMPTS = 20;

export function OnboardingForm(props: Props) {
  if (props.ready) {
    return (
      <FormReady accountLogin={props.accountLogin} initialRepos={props.repos} />
    );
  }
  return <PendingPoller installationId={props.installationId} />;
}

/* ---------- Pending: poll until repos appear ---------- */

function PendingPoller({ installationId }: { installationId: number }) {
  const [state, setState] = useState<
    | { kind: "loading" }
    | { kind: "ready"; accountLogin: string; repos: RepoRow[] }
    | { kind: "no-repos"; accountLogin: string }
    | { kind: "timeout" }
  >({ kind: "loading" });
  const attemptsRef = useRef(0);

  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | null = null;

    const poll = async () => {
      if (cancelled) return;
      attemptsRef.current += 1;
      try {
        const res = await fetch(
          `/api/onboarding/status?installation_id=${installationId}`,
          { cache: "no-store" },
        );
        const json = (await res.json()) as
          | { ready: true; accountLogin: string; repos: RepoRow[] }
          | { ready: false; reason: string; accountLogin?: string };

        if (cancelled) return;

        if (json.ready) {
          setState({ kind: "ready", accountLogin: json.accountLogin, repos: json.repos });
          return;
        }

        if (json.reason === "no-repos" && json.accountLogin) {
          // Install exists but no repos selected — that's a settled state, not a race.
          // Show the no-repos card immediately rather than spinning forever.
          setState({ kind: "no-repos", accountLogin: json.accountLogin });
          return;
        }
      } catch {
        // Network blip — keep polling.
      }

      if (attemptsRef.current >= MAX_POLL_ATTEMPTS) {
        setState({ kind: "timeout" });
        return;
      }
      timer = setTimeout(poll, POLL_INTERVAL_MS);
    };

    void poll();
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [installationId]);

  if (state.kind === "ready") {
    return <FormReady accountLogin={state.accountLogin} initialRepos={state.repos} />;
  }
  if (state.kind === "no-repos") {
    return <NoReposBody accountLogin={state.accountLogin} />;
  }
  if (state.kind === "timeout") {
    return <TimeoutBody />;
  }
  return <LoadingBody />;
}

function LoadingBody() {
  return (
    <div className="flex flex-col items-center gap-3 px-6 py-14 text-center">
      <RefreshCw className="size-5 animate-spin text-[var(--color-muted)]" />
      <div className="text-sm text-[var(--color-muted)]">
        Finishing the install — picking up your repositories from GitHub…
      </div>
    </div>
  );
}

function TimeoutBody() {
  return (
    <div className="flex flex-col items-center gap-3 px-6 py-14 text-center">
      <div className="text-sm font-medium text-[var(--color-foreground)]">
        Still waiting on GitHub
      </div>
      <p className="max-w-sm text-xs text-[var(--color-muted)]">
        The install event hasn&apos;t arrived after 30 seconds. Try refreshing — if it
        still doesn&apos;t show up, reopen the GitHub App settings and confirm the install
        finished.
      </p>
      <Button onClick={() => window.location.reload()} variant="secondary" size="sm">
        Refresh
      </Button>
    </div>
  );
}

function NoReposBody({ accountLogin }: { accountLogin: string }) {
  return (
    <div className="flex flex-col items-center gap-3 px-6 py-14 text-center">
      <div className="text-sm font-medium text-[var(--color-foreground)]">
        No repositories selected
      </div>
      <p className="max-w-sm text-xs text-[var(--color-muted)]">
        The install on{" "}
        <span className="font-mono text-[var(--color-foreground)]">{accountLogin}</span>{" "}
        doesn&apos;t have access to any repos. Open the GitHub App settings, grant access,
        then reload this page.
      </p>
    </div>
  );
}

/* ---------- Ready: actual form ---------- */

function FormReady({
  accountLogin: _accountLogin,
  initialRepos,
}: {
  accountLogin: string;
  initialRepos: RepoRow[];
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [choices, setChoices] = useState<Record<number, Language>>(() => {
    const init: Record<number, Language> = {};
    for (const r of initialRepos) {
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
      const payload = initialRepos.map((r) => ({
        repoId: r.id,
        language: choices[r.id],
      }));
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
        {initialRepos.map((repo) => (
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
    <div className="flex flex-wrap gap-0.5 self-start rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-background)] p-0.5">
      {LANGUAGE_OPTIONS.map((opt) => (
        <button
          key={opt.value}
          type="button"
          onClick={() => onChange(opt.value)}
          className={cn(
            "rounded-[var(--radius-sm)] px-2.5 py-1 text-xs font-medium transition-colors sm:px-3",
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
