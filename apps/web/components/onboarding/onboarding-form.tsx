"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { Check, Lock, RefreshCw } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { DocProfile, PlanTier, RepoLanguage } from "@/lib/db/schema";
import { DOC_PROFILE_LABELS, PLAN_LIMITS } from "@/lib/plans";
import { cn } from "@/lib/utils";

const LANGUAGE_OPTIONS = [
  { value: "auto", label: "Auto" },
  { value: "en", label: "English" },
  { value: "es", label: "Español" },
  { value: "pt", label: "Português" },
] as const;

type Language = (typeof LANGUAGE_OPTIONS)[number]["value"];
const ALL_PROFILES: DocProfile[] = ["minimal", "basic", "standard", "detailed"];

interface RepoRow {
  id: number;
  fullName: string;
  language: RepoLanguage | string;
  docProfile: DocProfile | string;
  overLimit: boolean;
}

interface InitialReady {
  ready: true;
  accountLogin: string;
  userPlan: PlanTier;
  repos: RepoRow[];
}

interface InitialPending {
  ready: false;
  installationId: number;
  userPlan: PlanTier;
}

type Props = InitialReady | InitialPending;

const POLL_INTERVAL_MS = 1500;
/** Stop polling after ~30s — at that point something is genuinely wrong. */
const MAX_POLL_ATTEMPTS = 20;

export function OnboardingForm(props: Props) {
  if (props.ready) {
    return (
      <ConfigureFlow
        accountLogin={props.accountLogin}
        initialPlan={props.userPlan}
        initialRepos={props.repos}
      />
    );
  }
  return (
    <PendingPoller
      installationId={props.installationId}
      initialPlan={props.userPlan}
    />
  );
}

/* ---------- Pending: poll until repos appear ---------- */

function PendingPoller({
  installationId,
  initialPlan,
}: {
  installationId: number;
  initialPlan: PlanTier;
}) {
  const [state, setState] = useState<
    | { kind: "loading" }
    | { kind: "ready"; accountLogin: string; userPlan: PlanTier; repos: RepoRow[] }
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
          | { ready: true; accountLogin: string; userPlan: PlanTier; repos: RepoRow[] }
          | { ready: false; reason: string; accountLogin?: string };

        if (cancelled) return;

        if (json.ready) {
          setState({
            kind: "ready",
            accountLogin: json.accountLogin,
            userPlan: json.userPlan,
            repos: json.repos,
          });
          return;
        }

        if (json.reason === "no-repos" && json.accountLogin) {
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
    return (
      <ConfigureFlow
        accountLogin={state.accountLogin}
        initialPlan={state.userPlan}
        initialRepos={state.repos}
      />
    );
  }
  if (state.kind === "no-repos") {
    return <NoReposBody accountLogin={state.accountLogin} />;
  }
  if (state.kind === "timeout") {
    return <TimeoutBody />;
  }
  void initialPlan;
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

/* ---------- Configure flow: plan picker → repos ---------- */

function ConfigureFlow({
  accountLogin: _accountLogin,
  initialPlan,
  initialRepos,
}: {
  accountLogin: string;
  initialPlan: PlanTier;
  initialRepos: RepoRow[];
}) {
  // Skip the plan step if the user already chose a plan in a prior session.
  const [step, setStep] = useState<"plan" | "repos">(
    initialPlan === "free" ? "plan" : "repos",
  );
  const [plan, setPlan] = useState<PlanTier>(initialPlan);

  if (step === "plan") {
    return (
      <PlanStep
        currentPlan={plan}
        onContinue={(next) => {
          setPlan(next);
          setStep("repos");
        }}
      />
    );
  }
  return <ReposStep plan={plan} initialRepos={initialRepos} />;
}

/* ---------- Step 1: plan picker ---------- */

function PlanStep({
  currentPlan,
  onContinue,
}: {
  currentPlan: PlanTier;
  onContinue: (plan: PlanTier) => void;
}) {
  const [redeemOpen, setRedeemOpen] = useState(false);

  return (
    <div className="flex flex-col gap-4 p-6">
      <div className="text-sm text-[var(--color-muted)]">
        Pick a plan. You can change it anytime from Settings.
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <PlanCard
          plan="free"
          highlighted={currentPlan === "free"}
          onSelect={() => onContinue("free")}
          ctaLabel="Continue with Free"
        />
        <PlanCard
          plan="pro"
          onSelect={() => setRedeemOpen(true)}
          ctaLabel="I have a Pro code"
        />
        <PlanCard
          plan="max"
          onSelect={() => setRedeemOpen(true)}
          ctaLabel="I have a Max code"
        />
      </div>

      {redeemOpen && (
        <RedeemInline onSuccess={(p) => onContinue(p)} onCancel={() => setRedeemOpen(false)} />
      )}
    </div>
  );
}

function PlanCard({
  plan,
  highlighted,
  onSelect,
  ctaLabel,
}: {
  plan: PlanTier;
  highlighted?: boolean;
  onSelect: () => void;
  ctaLabel: string;
}) {
  const limits = PLAN_LIMITS[plan];
  return (
    <div
      className={cn(
        "flex flex-col gap-3 rounded-[var(--radius-md)] border bg-[var(--color-background)] p-4 transition-colors",
        highlighted ? "border-[var(--color-accent)]" : "border-[var(--color-border)]",
      )}
    >
      <div className="flex items-baseline justify-between gap-2">
        <div className="text-sm font-semibold text-[var(--color-foreground)]">
          {limits.label}
        </div>
        <div className="font-mono text-xs text-[var(--color-muted)]">
          {limits.priceUsd === 0 ? "Free" : `$${limits.priceUsd}/mo`}
        </div>
      </div>
      <ul className="flex flex-col gap-1 text-xs text-[var(--color-muted)]">
        <li className="flex items-center gap-2">
          <Check className="size-3 text-[var(--color-accent)]" />
          {limits.repos} repo{limits.repos === 1 ? "" : "s"}
        </li>
        <li className="flex items-center gap-2">
          <Check className="size-3 text-[var(--color-accent)]" />
          ~{Math.round(limits.capacityUsd / 0.05)} pages/mo capacity
        </li>
        <li className="flex items-center gap-2">
          <Check className="size-3 text-[var(--color-accent)]" />
          Profiles: {limits.allowedProfiles.map((p) => DOC_PROFILE_LABELS[p].label).join(", ")}
        </li>
      </ul>
      <Button onClick={onSelect} variant={plan === "free" ? "light" : "primary"} size="sm">
        {ctaLabel}
      </Button>
    </div>
  );
}

function RedeemInline({
  onSuccess,
  onCancel,
}: {
  onSuccess: (plan: PlanTier) => void;
  onCancel: () => void;
}) {
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const res = await fetch("/api/me/redeem-code", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        plan?: PlanTier;
        error?: string;
      };
      if (!res.ok || !json.ok || !json.plan) {
        setError(json.error ?? `Failed (${res.status})`);
        return;
      }
      onSuccess(json.plan);
    });
  };

  return (
    <form
      onSubmit={submit}
      className="flex flex-col gap-3 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-background)] p-4"
    >
      <div className="text-sm font-medium text-[var(--color-foreground)]">
        Redeem your code
      </div>
      <Input
        value={code}
        onChange={(e) => setCode(e.target.value.toUpperCase())}
        placeholder="PRO-ABC12345"
        mono
      />
      {error && <p className="text-xs text-[var(--color-danger)]">{error}</p>}
      <div className="flex justify-end gap-2">
        <Button type="button" onClick={onCancel} variant="ghost" size="sm">
          Cancel
        </Button>
        <Button type="submit" disabled={isPending || code.trim().length === 0} size="sm">
          {isPending ? "Redeeming…" : "Apply"}
        </Button>
      </div>
    </form>
  );
}

/* ---------- Step 2: per-repo language + profile ---------- */

function ReposStep({
  plan,
  initialRepos,
}: {
  plan: PlanTier;
  initialRepos: RepoRow[];
}) {
  const router = useRouter();
  const limits = PLAN_LIMITS[plan];
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [languages, setLanguages] = useState<Record<number, Language>>(() => {
    const init: Record<number, Language> = {};
    for (const r of initialRepos) init[r.id] = (r.language as Language) ?? "auto";
    return init;
  });
  const [profiles, setProfiles] = useState<Record<number, DocProfile>>(() => {
    const init: Record<number, DocProfile> = {};
    for (const r of initialRepos) {
      const repoProfile = r.docProfile as DocProfile;
      // Repos created on Free start at minimal; bump to plan default if
      // user just upgraded but the row was inserted earlier.
      init[r.id] = limits.allowedProfiles.includes(repoProfile)
        ? repoProfile
        : limits.defaultProfile;
    }
    return init;
  });

  const submit = () => {
    setError(null);
    startTransition(async () => {
      const payload = initialRepos
        .filter((r) => !r.overLimit)
        .map((r) => ({
          repoId: r.id,
          language: languages[r.id],
          docProfile: profiles[r.id],
        }));
      if (payload.length === 0) {
        setError("All connected repos are over your plan limit. Upgrade or disconnect repos to continue.");
        return;
      }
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
        {initialRepos.map((repo) => {
          const blocked = repo.overLimit;
          return (
            <li
              key={repo.id}
              className={cn(
                "flex flex-col gap-3 px-6 py-4",
                blocked && "opacity-60",
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="font-mono text-sm text-[var(--color-foreground)]">
                  {repo.fullName}
                </div>
                {blocked && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-[var(--color-border)] px-2 py-0.5 text-[10px] uppercase tracking-wider text-[var(--color-muted)]">
                    <Lock className="size-3" /> over plan limit
                  </span>
                )}
              </div>
              {!blocked && (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <div className="mb-1 text-[10px] uppercase tracking-wider text-[var(--color-muted)]">
                      Language
                    </div>
                    <LanguageSegmented
                      value={languages[repo.id] ?? "auto"}
                      onChange={(v) => setLanguages((p) => ({ ...p, [repo.id]: v }))}
                    />
                  </div>
                  <div>
                    <div className="mb-1 text-[10px] uppercase tracking-wider text-[var(--color-muted)]">
                      Profile
                    </div>
                    <ProfileSegmented
                      value={profiles[repo.id] ?? limits.defaultProfile}
                      onChange={(v) => setProfiles((p) => ({ ...p, [repo.id]: v }))}
                      allowed={limits.allowedProfiles}
                    />
                    <div className="mt-1 text-[10px] text-[var(--color-muted)]">
                      {DOC_PROFILE_LABELS[profiles[repo.id] ?? limits.defaultProfile].hint}
                    </div>
                  </div>
                </div>
              )}
            </li>
          );
        })}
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

function ProfileSegmented({
  value,
  onChange,
  allowed,
}: {
  value: DocProfile;
  onChange: (v: DocProfile) => void;
  allowed: readonly DocProfile[];
}) {
  return (
    <div className="flex flex-wrap gap-0.5 self-start rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-background)] p-0.5">
      {ALL_PROFILES.map((p) => {
        const ok = allowed.includes(p);
        const active = value === p;
        return (
          <button
            key={p}
            type="button"
            onClick={() => ok && onChange(p)}
            disabled={!ok}
            title={
              ok
                ? DOC_PROFILE_LABELS[p].hint
                : `${DOC_PROFILE_LABELS[p].label} requires a paid plan`
            }
            className={cn(
              "rounded-[var(--radius-sm)] px-2.5 py-1 text-xs font-medium transition-colors sm:px-3",
              active
                ? "bg-[var(--color-surface-elevated)] text-[var(--color-foreground)]"
                : ok
                  ? "text-[var(--color-muted)] hover:text-[var(--color-foreground)]"
                  : "cursor-not-allowed text-[var(--color-muted-strong)]",
            )}
          >
            {DOC_PROFILE_LABELS[p].label}
          </button>
        );
      })}
    </div>
  );
}
