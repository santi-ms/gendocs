import { NextResponse } from "next/server";

import { requireUserOr401, resolveInstallForUser } from "@/lib/auth";
import { listReposByInstallation } from "@/lib/db/repository";

/**
 * GET /api/onboarding/status?installation_id=N
 *
 * Polled by the onboarding client while it waits for the install webhook
 * to populate the `installations` and `repos` tables. Returns the same
 * shape the form needs so the client can switch from skeleton → form
 * without an extra request.
 *
 * Auth: requires a valid session (401) and that the install belongs to
 * the caller — including the same self-claim path as the page (403 only
 * if a different user actually owns it).
 */
export async function GET(req: Request) {
  const auth = await requireUserOr401();
  if (auth.error) return auth.error;

  const url = new URL(req.url);
  const raw = url.searchParams.get("installation_id");
  const installationId = raw ? Number(raw) : NaN;
  if (!Number.isFinite(installationId) || installationId <= 0) {
    return NextResponse.json({ error: "Invalid installation_id" }, { status: 400 });
  }

  const access = await resolveInstallForUser({
    user: auth.user,
    githubInstallationId: installationId,
  });

  if (access.kind === "forbidden") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  if (access.kind === "not-found") {
    // Webhook hasn't landed yet. Client keeps polling.
    return NextResponse.json({ ready: false, reason: "no-installation" });
  }

  const installation = access.installation;
  const repos = await listReposByInstallation(installation.id);
  if (repos.length === 0) {
    return NextResponse.json({
      ready: false,
      reason: "no-repos",
      accountLogin: installation.accountLogin,
    });
  }

  return NextResponse.json({
    ready: true,
    accountLogin: installation.accountLogin,
    userPlan: auth.user.plan,
    repos: repos.map((r) => ({
      id: r.id,
      fullName: r.fullName,
      language: r.language,
      docProfile: r.docProfile,
      overLimit: r.overLimit,
    })),
  });
}
