import { NextResponse } from "next/server";

import { requireUserOr401 } from "@/lib/auth";
import { assertSameOrigin } from "@/lib/auth/csrf";
import { getInstallationOctokit } from "@/lib/github/app";
import { inngest } from "@/lib/inngest/client";
import { getRepoForTrigger } from "@/lib/db/repository";

/**
 * POST /api/repos/[org]/[repo]/run
 *
 * Manual "Run now" — enqueue an Inngest event so the worker generates
 * docs against the current HEAD of the default branch. Used from the
 * repo detail page when the user wants to re-run without pushing.
 *
 * Body (optional): `{ fullRebuild?: boolean }` — when true, ignore the
 * latest succeeded `toSha` and regenerate every doc from scratch.
 *
 * `fromSha` reuses the latest succeeded job's `toSha` so the run is an
 * incremental update. If no succeeded job exists yet we fall back to a
 * full rebuild (matches the install-time bootstrap path).
 *
 * Refuses to enqueue if a run is already queued/running for the repo.
 */
export async function POST(
  req: Request,
  ctx: { params: Promise<{ org: string; repo: string }> },
) {
  const csrf = assertSameOrigin(req);
  if (csrf) return csrf;
  const auth = await requireUserOr401();
  if (auth.error) return auth.error;

  const { org, repo } = await ctx.params;
  const fullName = `${org}/${repo}`;

  // Body is optional — empty body means "incremental run".
  let forceFullRebuild = false;
  try {
    const text = await req.text();
    if (text) {
      const parsed = JSON.parse(text) as { fullRebuild?: unknown };
      forceFullRebuild = parsed.fullRebuild === true;
    }
  } catch {
    // Ignore — treat as no body.
  }

  const data = await getRepoForTrigger(fullName, auth.user.id);
  if (!data) {
    return NextResponse.json({ error: "Repo not found" }, { status: 404 });
  }

  if (
    data.latestJob &&
    (data.latestJob.status === "queued" || data.latestJob.status === "running")
  ) {
    return NextResponse.json(
      { error: "A job is already in flight for this repo" },
      { status: 409 },
    );
  }

  // Look up the current HEAD on the default branch via the installation.
  let toSha: string;
  try {
    const octokit = await getInstallationOctokit(data.installation.githubInstallationId);
    const branchRes = await octokit.request(
      "GET /repos/{owner}/{repo}/branches/{branch}",
      { owner: org, repo, branch: data.repo.defaultBranch },
    );
    toSha = branchRes.data.commit.sha;
  } catch (err) {
    console.error("[run] failed to resolve default-branch HEAD", err);
    return NextResponse.json(
      { error: "Could not resolve default branch HEAD" },
      { status: 502 },
    );
  }

  // Find the most recent succeeded job to anchor the diff. Skipped /
  // failed runs don't move the watermark. The user can request a full
  // rebuild explicitly via `fullRebuild=true` in the body.
  const fromSha =
    forceFullRebuild
      ? ""
      : data.latestJob && data.latestJob.status === "succeeded"
        ? data.latestJob.toSha ?? ""
        : "";

  await inngest.send({
    name: "github/repo-changed",
    data: {
      installationId: data.installation.githubInstallationId,
      repoFullName: fullName,
      defaultBranch: data.repo.defaultBranch,
      fromSha,
      toSha,
      fullRebuild: !fromSha,
    },
  });

  return NextResponse.json({ ok: true, fullRebuild: !fromSha });
}
