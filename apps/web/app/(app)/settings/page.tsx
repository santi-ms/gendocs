import Link from "next/link";
import type { Route } from "next";
import { ExternalLink } from "lucide-react";

import { AppTopbar } from "@/components/app-shell/app-topbar";
import { NotificationsToggle } from "@/components/settings/notifications-toggle";
import { RedeemCodeForm } from "@/components/settings/redeem-code-form";
import { RepoLanguageSelector } from "@/components/settings/repo-language-selector";
import { RepoProfileSelector } from "@/components/settings/repo-profile-selector";
import { requireUser } from "@/lib/auth";
import {
  countActiveReposForUser,
  ensureCurrentUsagePeriod,
  listInstallationsByUser,
  listReposByUser,
} from "@/lib/db/repository";
import type {
  DocProfile,
  Installation,
  RepoLanguage,
  User,
} from "@/lib/db/schema";
import { timeAgo } from "@/lib/format";
import {
  capacityPct,
  currentPeriodBounds,
  DOC_PROFILE_LABELS,
  PLAN_LIMITS,
} from "@/lib/plans";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

const TABS = [
  { key: "account", label: "Account", href: "/settings" as Route },
  { key: "plan", label: "Plan", href: "/settings?tab=plan" as Route },
  { key: "repos", label: "Repos", href: "/settings?tab=repos" as Route },
] as const;

type TabKey = (typeof TABS)[number]["key"];

interface Props {
  searchParams: Promise<{ tab?: string }>;
}

export default async function SettingsPage({ searchParams }: Props) {
  const user = await requireUser();
  const { tab: tabParam } = await searchParams;
  const tab: TabKey =
    tabParam === "plan" ? "plan" : tabParam === "repos" ? "repos" : "account";

  const [userInstalls, repoRows, period, repoCount] = await Promise.all([
    listInstallationsByUser(user.id),
    listReposByUser(user.id),
    ensureCurrentUsagePeriod(user.id),
    countActiveReposForUser(user.id),
  ]);

  return (
    <>
      <AppTopbar crumbs={[{ label: "Settings" }]} />

      <main className="flex-1 px-4 pb-12 pt-20 sm:px-6 md:px-8">
        <div className="mx-auto max-w-3xl">
          <div className="mb-6">
            <h1 className="text-2xl font-semibold tracking-tight text-[var(--color-foreground)]">
              Settings
            </h1>
            <p className="mt-1.5 text-sm text-[var(--color-muted)]">
              Account, plan capacity, and per-repo documentation settings.
            </p>
          </div>

          <div className="-mx-4 mb-8 overflow-x-auto border-b border-[var(--color-border)] sm:mx-0">
            <div className="flex min-w-max gap-6 px-4 sm:px-0">
              {TABS.map((t) => (
                <Link
                  key={t.key}
                  href={t.href}
                  scroll={false}
                  className={cn(
                    "-mb-px shrink-0 whitespace-nowrap border-b-2 pb-2 text-sm font-medium transition-colors",
                    tab === t.key
                      ? "border-[var(--color-accent)] text-[var(--color-foreground)]"
                      : "border-transparent text-[var(--color-muted)] hover:text-[var(--color-foreground)]",
                  )}
                >
                  {t.label}
                </Link>
              ))}
            </div>
          </div>

          {tab === "account" && (
            <AccountTab user={user} installations={userInstalls} />
          )}
          {tab === "plan" && (
            <PlanTab
              user={user}
              repoCount={repoCount}
              periodCostUsd={period.costUsdAccumulated}
              periodJobsCount={period.jobsCount}
            />
          )}
          {tab === "repos" && (
            <ReposTab
              userPlan={user.plan}
              repos={repoRows.map((r) => r.repo)}
            />
          )}
        </div>
      </main>
    </>
  );
}

/* ---------- Account tab ---------- */

function AccountTab({
  user,
  installations,
}: {
  user: {
    login: string;
    avatarUrl: string | null;
    email: string | null;
    emailNotifications: boolean;
    createdAt: Date;
    lastSeenAt: Date;
  };
  installations: Installation[];
}) {
  return (
    <div className="flex flex-col gap-6">
      <Card title="GitHub account">
        <div className="flex flex-col gap-5">
          <div className="flex items-center gap-4">
            <Avatar avatarUrl={user.avatarUrl} login={user.login} />
            <div className="min-w-0 flex-1">
              <a
                href={`https://github.com/${user.login}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 truncate font-mono text-sm text-[var(--color-foreground)] transition-colors hover:text-[var(--color-accent)]"
              >
                {user.login}
                <ExternalLink className="size-3" />
              </a>
              <div className="mt-0.5 text-xs text-[var(--color-muted)]">
                {user.email ? `${user.email} · ` : ""}
                Connected {timeAgo(user.createdAt)} · Last seen {timeAgo(user.lastSeenAt)}
              </div>
            </div>
          </div>
          <hr className="border-[var(--color-border)]" />
          <NotificationsToggle
            initialEnabled={user.emailNotifications}
            hasEmail={user.email !== null}
          />
        </div>
      </Card>

      <Card title="Installations">
        <div className="mb-4 flex flex-col gap-1.5 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-background)] px-3 py-2.5">
          <div className="text-xs text-[var(--color-foreground)]">
            Missing an install?
          </div>
          <div className="text-[11px] text-[var(--color-muted)]">
            Re-authenticate to refresh org installs you can manage. Useful if you
            installed the App in a browser without a session, or after renaming
            your GitHub login.
          </div>
          <a
            href="/api/auth/login?next=%2Fsettings"
            className="mt-1.5 self-start inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-1 text-xs text-[var(--color-foreground)] transition-colors hover:bg-[var(--color-surface-elevated)]"
          >
            Reconnect with GitHub
          </a>
        </div>
        {installations.length === 0 ? (
          <p className="text-sm text-[var(--color-muted)]">
            No GitHub App installations yet. Install gendocs on a repo to get started.
          </p>
        ) : (
          <ul className="-mx-5 divide-y divide-[var(--color-border)]">
            {installations.map((inst) => (
              <li
                key={inst.id}
                className="flex flex-col gap-2 px-5 py-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <div className="font-mono text-sm text-[var(--color-foreground)]">
                    {inst.accountLogin}
                  </div>
                  <div className="mt-0.5 text-xs text-[var(--color-muted)]">
                    {inst.accountType} · installed {timeAgo(inst.createdAt)}
                  </div>
                </div>
                <a
                  href={installManageUrl(inst)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex shrink-0 items-center gap-1.5 self-start text-xs text-[var(--color-muted)] transition-colors hover:text-[var(--color-foreground)] sm:self-auto"
                >
                  Manage on GitHub
                  <ExternalLink className="size-3" />
                </a>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

function installManageUrl(inst: Installation): string {
  if (inst.accountType === "Organization") {
    return `https://github.com/organizations/${inst.accountLogin}/settings/installations/${inst.githubInstallationId}`;
  }
  return `https://github.com/settings/installations/${inst.githubInstallationId}`;
}

/* ---------- Plan tab ---------- */

function PlanTab({
  user,
  repoCount,
  periodCostUsd,
  periodJobsCount,
}: {
  user: User;
  repoCount: number;
  periodCostUsd: number;
  periodJobsCount: number;
}) {
  const limits = PLAN_LIMITS[user.plan];
  const pct = capacityPct({
    costUsdAccumulated: periodCostUsd,
    capacityUsd: limits.capacityUsd,
  });
  const { end } = currentPeriodBounds();
  const overCapacity = pct >= 100;

  return (
    <div className="flex flex-col gap-6">
      <Card title="Current plan">
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-4">
            <div>
              <div className="text-sm font-medium text-[var(--color-foreground)]">
                {limits.label}
              </div>
              <div className="mt-0.5 text-xs text-[var(--color-muted)]">
                {limits.priceUsd === 0 ? "Free" : `$${limits.priceUsd}/mo`} ·{" "}
                {repoCount} / {limits.repos} repos used
                {user.planUpdatedAt
                  ? ` · upgraded ${timeAgo(user.planUpdatedAt)}`
                  : ""}
              </div>
            </div>
            <span
              className={cn(
                "rounded-full border px-2.5 py-0.5 text-[11px] font-medium uppercase tracking-wider",
                user.plan === "free"
                  ? "border-[var(--color-border)] text-[var(--color-muted)]"
                  : "border-[var(--color-accent)]/40 bg-[var(--color-accent)]/10 text-[var(--color-accent)]",
              )}
            >
              {user.plan}
            </span>
          </div>
        </div>
      </Card>

      <Card title="Capacity this month">
        <div className="flex flex-col gap-3">
          <div className="flex items-baseline justify-between gap-4">
            <div className="font-mono text-2xl text-[var(--color-foreground)]">
              {Math.round(pct)}%
            </div>
            <div className="text-xs text-[var(--color-muted)]">
              Resets {end.toISOString().slice(0, 10)}
            </div>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-[var(--color-background)]">
            <div
              className={cn(
                "h-full rounded-full transition-all",
                overCapacity
                  ? "bg-[var(--color-danger)]"
                  : pct > 80
                    ? "bg-[#eab308]"
                    : "bg-[var(--color-accent)]",
              )}
              style={{ width: `${Math.max(2, Math.min(100, pct))}%` }}
            />
          </div>
          <div className="text-xs text-[var(--color-muted)]">
            {periodJobsCount} job{periodJobsCount === 1 ? "" : "s"} run this month.{" "}
            {overCapacity
              ? "You're at capacity — new jobs are paused until reset."
              : "Each job consumes capacity proportional to LLM cost. Skipped jobs are free."}
          </div>
        </div>
      </Card>

      <Card title="Redeem code">
        <p className="mb-3 text-xs text-[var(--color-muted)]">
          Enter a code to upgrade your plan. Codes are case-insensitive.
        </p>
        <RedeemCodeForm />
      </Card>
    </div>
  );
}

/* ---------- Repos tab ---------- */

function ReposTab({
  userPlan,
  repos,
}: {
  userPlan: User["plan"];
  repos: {
    id: number;
    fullName: string;
    language: RepoLanguage;
    docProfile: DocProfile;
    overLimit: boolean;
  }[];
}) {
  const limits = PLAN_LIMITS[userPlan];

  if (repos.length === 0) {
    return (
      <Card title="Connected repos">
        <p className="text-sm text-[var(--color-muted)]">
          No connected repos yet. Once you install gendocs on a repo, you&apos;ll be able to change
          its doc language and depth here.
        </p>
      </Card>
    );
  }

  return (
    <Card title="Connected repos">
      <p className="mb-4 text-xs text-[var(--color-muted)]">
        Per-repo language and documentation depth. Worker reads both on the next run.
      </p>
      <ul className="-mx-5 divide-y divide-[var(--color-border)]">
        {repos.map((r) => (
          <li key={r.id} className="flex flex-col gap-3 px-5 py-4">
            <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0 font-mono text-sm text-[var(--color-foreground)]">
                {r.fullName}
                {r.overLimit && (
                  <span className="ml-2 rounded-full border border-[var(--color-danger)]/40 bg-[var(--color-danger)]/10 px-2 py-0.5 text-[10px] uppercase tracking-wider text-[var(--color-danger)]">
                    over plan
                  </span>
                )}
              </div>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <div className="mb-1 text-[10px] uppercase tracking-wider text-[var(--color-muted)]">
                  Language
                </div>
                <RepoLanguageSelector fullName={r.fullName} initial={r.language} />
              </div>
              <div>
                <div className="mb-1 text-[10px] uppercase tracking-wider text-[var(--color-muted)]">
                  Profile
                </div>
                <RepoProfileSelector
                  fullName={r.fullName}
                  initial={r.docProfile}
                  allowedProfiles={limits.allowedProfiles}
                />
              </div>
            </div>
            <div className="text-[10px] text-[var(--color-muted)]">
              {DOC_PROFILE_LABELS[r.docProfile].hint}
            </div>
          </li>
        ))}
      </ul>
    </Card>
  );
}

/* ---------- Helpers ---------- */

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)]">
      <header className="border-b border-[var(--color-border)] px-5 py-3">
        <h2 className="text-sm font-medium text-[var(--color-foreground)]">{title}</h2>
      </header>
      <div className="p-5">{children}</div>
    </section>
  );
}

function Avatar({ avatarUrl, login }: { avatarUrl: string | null; login: string }) {
  if (avatarUrl) {
    // eslint-disable-next-line @next/next/no-img-element -- GitHub avatar URL, no need to optimize
    return (
      <img
        src={avatarUrl}
        alt=""
        width={40}
        height={40}
        className="size-10 shrink-0 rounded-full border border-[var(--color-border)] object-cover"
      />
    );
  }
  return (
    <span className="flex size-10 shrink-0 items-center justify-center rounded-full border border-[var(--color-border)] bg-[var(--color-surface-elevated)] text-sm font-semibold uppercase text-[var(--color-foreground)]">
      {login.slice(0, 1)}
    </span>
  );
}
