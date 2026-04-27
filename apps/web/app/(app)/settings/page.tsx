import Link from "next/link";
import type { Route } from "next";
import { ExternalLink } from "lucide-react";

import { AppTopbar } from "@/components/app-shell/app-topbar";
import { RepoLanguageSelector } from "@/components/settings/repo-language-selector";
import { requireUser } from "@/lib/auth";
import { listInstallationsByUser, listReposByUser } from "@/lib/db/repository";
import type { Installation, RepoLanguage } from "@/lib/db/schema";
import { timeAgo } from "@/lib/format";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

const TABS = [
  { key: "account", label: "Account", href: "/settings" as Route },
  { key: "repos", label: "Repos", href: "/settings?tab=repos" as Route },
] as const;

type TabKey = (typeof TABS)[number]["key"];

interface Props {
  searchParams: Promise<{ tab?: string }>;
}

export default async function SettingsPage({ searchParams }: Props) {
  const user = await requireUser();
  const { tab: tabParam } = await searchParams;
  const tab: TabKey = tabParam === "repos" ? "repos" : "account";

  const [userInstalls, repoRows] = await Promise.all([
    listInstallationsByUser(user.id),
    listReposByUser(user.id),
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
              Account info and per-repo documentation language.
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

          {tab === "account" ? (
            <AccountTab user={user} installations={userInstalls} />
          ) : (
            <ReposTab repos={repoRows.map((r) => r.repo)} />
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
  user: { login: string; avatarUrl: string | null; createdAt: Date; lastSeenAt: Date };
  installations: Installation[];
}) {
  return (
    <div className="flex flex-col gap-6">
      <Card title="GitHub account">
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
              Connected {timeAgo(user.createdAt)} · Last seen {timeAgo(user.lastSeenAt)}
            </div>
          </div>
        </div>
      </Card>

      <Card title="Installations">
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

/* ---------- Repos tab ---------- */

function ReposTab({
  repos,
}: {
  repos: { id: number; fullName: string; language: RepoLanguage }[];
}) {
  if (repos.length === 0) {
    return (
      <Card title="Documentation language">
        <p className="text-sm text-[var(--color-muted)]">
          No connected repos yet. Once you install gendocs on a repo, you&apos;ll be able to change
          its doc language here.
        </p>
      </Card>
    );
  }

  return (
    <Card title="Documentation language">
      <p className="mb-4 text-xs text-[var(--color-muted)]">
        The worker reads this on the next run. <span className="font-mono">Auto</span> detects from
        the README on the first run, then sticks with whatever it picked.
      </p>
      <ul className="-mx-5 divide-y divide-[var(--color-border)]">
        {repos.map((r) => (
          <li
            key={r.id}
            className="flex flex-col gap-2 px-5 py-3 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="min-w-0 font-mono text-sm text-[var(--color-foreground)]">
              {r.fullName}
            </div>
            <RepoLanguageSelector fullName={r.fullName} initial={r.language} />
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
