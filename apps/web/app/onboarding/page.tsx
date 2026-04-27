import { Github, RefreshCw } from "lucide-react";

import { OnboardingForm } from "@/components/onboarding/onboarding-form";
import { RefreshButton } from "@/components/onboarding/refresh-button";
import { Button } from "@/components/ui/button";
import {
  findInstallationByGithubId,
  listReposByInstallation,
} from "@/lib/db/repository";

export const dynamic = "force-dynamic";

interface PageProps {
  searchParams: Promise<{
    installation_id?: string;
    setup_action?: string;
  }>;
}

/**
 * Post-install onboarding. GitHub redirects here after the user installs the
 * App, with `?installation_id=<n>&setup_action=install` appended automatically.
 *
 * The page lists every repo the install has access to and lets the user pick
 * the documentation language per repo. The choice is persisted on `repos.language`
 * and read by the worker on the first run; `auto` triggers README-based detection.
 */
export default async function OnboardingPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const installationIdRaw = params.installation_id;

  if (!installationIdRaw) {
    return <NoInstallationCard />;
  }

  const installationId = Number(installationIdRaw);
  if (!Number.isFinite(installationId) || installationId <= 0) {
    return <NoInstallationCard error="The installation ID in the URL is not valid." />;
  }

  const installation = await findInstallationByGithubId(installationId);
  if (!installation) {
    return <PendingInstallCard />;
  }

  const repos = await listReposByInstallation(installation.id);

  if (repos.length === 0) {
    return <NoReposCard accountLogin={installation.accountLogin} />;
  }

  return (
    <div className="w-full max-w-2xl">
      <div className="overflow-hidden rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)]">
        <div className="border-b border-[var(--color-border)] px-6 py-5">
          <h1 className="text-xl font-semibold tracking-tight text-[var(--color-foreground)]">
            Pick a documentation language
          </h1>
          <p className="mt-1.5 text-sm text-[var(--color-muted)]">
            Installed on{" "}
            <span className="font-mono text-[var(--color-foreground)]">
              {installation.accountLogin}
            </span>
            . Gendocs will write docs in the language you choose. Pick{" "}
            <span className="font-mono">Auto</span> to let it detect from your README.
          </p>
        </div>
        <OnboardingForm
          repos={repos.map((r) => ({
            id: r.id,
            fullName: r.fullName,
            language: r.language,
          }))}
        />
      </div>
    </div>
  );
}

function NoInstallationCard({ error }: { error?: string }) {
  const slug = process.env.GITHUB_APP_SLUG ?? "gendocs-dev-santi-ms";
  const installUrl = `https://github.com/apps/${slug}/installations/new`;
  return (
    <div className="w-full max-w-md">
      <div className="flex flex-col items-center gap-5 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-6 py-12 text-center">
        <div className="flex size-12 items-center justify-center rounded-full border border-[var(--color-border)]">
          <Github className="size-5 text-[var(--color-foreground)]" />
        </div>
        <div>
          <h1 className="text-lg font-semibold tracking-tight text-[var(--color-foreground)]">
            Install gendocs on GitHub
          </h1>
          <p className="mx-auto mt-2 max-w-xs text-sm text-[var(--color-muted)]">
            {error ??
              "Pick the repositories you want documented. We'll open a PR with the first batch of docs as soon as the install finishes."}
          </p>
        </div>
        <Button asChild variant="primary" size="md">
          <a href={installUrl}>
            <Github className="size-4" />
            Install on GitHub
          </a>
        </Button>
      </div>
    </div>
  );
}

function PendingInstallCard() {
  return (
    <div className="w-full max-w-md">
      <div className="flex flex-col items-center gap-5 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-6 py-12 text-center">
        <div className="flex size-12 items-center justify-center rounded-full border border-[var(--color-border)]">
          <RefreshCw className="size-5 animate-spin text-[var(--color-muted)]" />
        </div>
        <div>
          <h1 className="text-lg font-semibold tracking-tight text-[var(--color-foreground)]">
            Finishing the install…
          </h1>
          <p className="mx-auto mt-2 max-w-xs text-sm text-[var(--color-muted)]">
            GitHub is sending us the install event. This usually takes a few seconds —
            refresh the page if it doesn&apos;t move along.
          </p>
        </div>
        <RefreshButton />
      </div>
    </div>
  );
}

function NoReposCard({ accountLogin }: { accountLogin: string }) {
  return (
    <div className="w-full max-w-md">
      <div className="flex flex-col items-center gap-4 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-6 py-12 text-center">
        <h1 className="text-lg font-semibold tracking-tight text-[var(--color-foreground)]">
          No repositories selected
        </h1>
        <p className="mx-auto mt-1 max-w-xs text-sm text-[var(--color-muted)]">
          The install on{" "}
          <span className="font-mono text-[var(--color-foreground)]">{accountLogin}</span>{" "}
          doesn&apos;t have access to any repos yet. Open the GitHub App settings and grant
          access, then come back here.
        </p>
      </div>
    </div>
  );
}
