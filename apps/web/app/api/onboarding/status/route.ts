import { NextResponse } from "next/server";

import {
  findInstallationByGithubId,
  listReposByInstallation,
} from "@/lib/db/repository";

/**
 * GET /api/onboarding/status?installation_id=N
 *
 * Polled by the onboarding client while it waits for the install webhook
 * to populate the `installations` and `repos` tables. Returns the same
 * shape the form needs so the client can switch from skeleton → form
 * without an extra request.
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const raw = url.searchParams.get("installation_id");
  const installationId = raw ? Number(raw) : NaN;
  if (!Number.isFinite(installationId) || installationId <= 0) {
    return NextResponse.json({ error: "Invalid installation_id" }, { status: 400 });
  }

  const installation = await findInstallationByGithubId(installationId);
  if (!installation) {
    return NextResponse.json({ ready: false, reason: "no-installation" });
  }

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
    repos: repos.map((r) => ({
      id: r.id,
      fullName: r.fullName,
      language: r.language,
    })),
  });
}
