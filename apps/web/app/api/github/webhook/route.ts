import { Webhooks } from "@octokit/webhooks";

import { getInstallationOctokit } from "@/lib/github/app";
import { inngest } from "@/lib/inngest/client";
import {
  countActiveReposForUser,
  findInstallationByGithubId,
  markInstallationUninstalled,
  markRepoDisconnected,
  upsertInstallation,
  upsertRepo,
} from "@/lib/db/repository";
import { getDb } from "@/lib/db/client";
import { installations, users } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { PLAN_LIMITS } from "@/lib/plans";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

let cachedWebhooks: Webhooks | null = null;
function getWebhooks(): Webhooks {
  if (cachedWebhooks) return cachedWebhooks;
  const secret = process.env.GITHUB_WEBHOOK_SECRET;
  if (!secret) {
    throw new Error("GITHUB_WEBHOOK_SECRET is not set. See .env.example for setup.");
  }
  cachedWebhooks = new Webhooks({ secret });
  return cachedWebhooks;
}

export async function POST(req: Request): Promise<Response> {
  const signature = req.headers.get("x-hub-signature-256") ?? "";
  const event = req.headers.get("x-github-event") ?? "";
  const deliveryId = req.headers.get("x-github-delivery") ?? "";
  const body = await req.text();

  let webhooks: Webhooks;
  try {
    webhooks = getWebhooks();
  } catch (err) {
    return Response.json({ error: (err as Error).message }, { status: 500 });
  }

  const valid = await webhooks.verify(body, signature);
  if (!valid) {
    return Response.json({ error: "invalid signature" }, { status: 401 });
  }

  let payload: AnyPayload;
  try {
    payload = JSON.parse(body) as AnyPayload;
  } catch {
    return Response.json({ error: "invalid JSON" }, { status: 400 });
  }

  // ------------------------------------------------------------------
  // installation.{created,deleted}
  // ------------------------------------------------------------------
  if (event === "installation") {
    if (payload.action === "created" && payload.installation && payload.repositories) {
      const inst = await upsertInstallation({
        githubInstallationId: payload.installation.id,
        accountLogin: payload.installation.account?.login ?? "unknown",
        accountType: payload.installation.account?.type ?? "User",
      });
      const queued = await recordReposAndDispatchInits(
        inst.id,
        payload.installation.id,
        payload.repositories,
      );
      return Response.json({ ok: true, deliveryId, action: "installed", queued });
    }

    if (payload.action === "deleted" && payload.installation) {
      await markInstallationUninstalled(payload.installation.id);
      return Response.json({ ok: true, deliveryId, action: "uninstalled" });
    }
  }

  // ------------------------------------------------------------------
  // installation_repositories.{added,removed}
  // ------------------------------------------------------------------
  if (event === "installation_repositories") {
    if (payload.action === "added" && payload.installation && payload.repositories_added) {
      const inst = await findInstallationByGithubId(payload.installation.id);
      if (!inst) {
        // We missed the install event — recover by upserting.
        const restored = await upsertInstallation({
          githubInstallationId: payload.installation.id,
          accountLogin: payload.installation.account?.login ?? "unknown",
          accountType: payload.installation.account?.type ?? "User",
        });
        const queued = await recordReposAndDispatchInits(
          restored.id,
          payload.installation.id,
          payload.repositories_added,
        );
        return Response.json({ ok: true, deliveryId, action: "repos-added", queued });
      }
      const queued = await recordReposAndDispatchInits(
        inst.id,
        payload.installation.id,
        payload.repositories_added,
      );
      return Response.json({ ok: true, deliveryId, action: "repos-added", queued });
    }

    if (payload.action === "removed" && payload.repositories_removed) {
      for (const r of payload.repositories_removed) {
        await markRepoDisconnected(r.full_name);
      }
      return Response.json({
        ok: true,
        deliveryId,
        action: "repos-removed",
        count: payload.repositories_removed.length,
      });
    }
  }

  // ------------------------------------------------------------------
  // push → incremental update
  // ------------------------------------------------------------------
  if (event === "push") {
    if (!payload.repository || !payload.installation) {
      return Response.json({ ok: true, ignored: "missing repository or installation" });
    }
    const defaultBranch = payload.repository.default_branch;
    if (payload.ref !== `refs/heads/${defaultBranch}`) {
      return Response.json({ ok: true, ignored: `ref=${payload.ref}` });
    }
    const fullRebuild = !payload.before || /^0+$/.test(payload.before);
    await inngest.send({
      name: "github/repo-changed",
      data: {
        installationId: payload.installation.id,
        repoFullName: payload.repository.full_name,
        defaultBranch,
        fromSha: payload.before ?? "",
        toSha: payload.after ?? "",
        fullRebuild,
      },
    });
    return Response.json({
      ok: true,
      queued: true,
      deliveryId,
      repo: payload.repository.full_name,
    });
  }

  return Response.json({ ok: true, ignored: `event=${event}` });
}

/**
 * For a list of repos coming from a `installation` or `installation_repositories`
 * event, fetch each one's default branch + HEAD via the API, persist the row,
 * and enqueue a full-rebuild Inngest event so the worker generates docs.
 *
 * Plan-aware: repos that would push the owner past their plan's repo cap are
 * stored with `over_limit = true` and we skip the init job for them. They
 * stay around so an upgrade can re-enable them without the user having to
 * reinstall on GitHub.
 */
async function recordReposAndDispatchInits(
  installationRowId: number,
  githubInstallationId: number,
  repoList: Array<{ full_name: string; name: string }>,
): Promise<string[]> {
  if (repoList.length === 0) return [];
  const octokit = await getInstallationOctokit(githubInstallationId);
  const queued: string[] = [];

  // Resolve the install owner so we can apply per-user repo caps. Orphan
  // installs (legacy / pre-auth) get the default Free cap.
  const db = getDb();
  const [ownerRow] = await db
    .select({ user: users })
    .from(installations)
    .innerJoin(users, eq(installations.userId, users.id))
    .where(eq(installations.id, installationRowId))
    .limit(1);
  const ownerUser = ownerRow?.user ?? null;
  const planLimits = ownerUser ? PLAN_LIMITS[ownerUser.plan] : PLAN_LIMITS.free;
  const initialDocProfile = planLimits.defaultProfile;
  let activeCount = ownerUser ? await countActiveReposForUser(ownerUser.id) : 0;

  for (const r of repoList) {
    const [owner, repoName] = r.full_name.split("/") as [string, string];
    try {
      const meta = await octokit.request("GET /repos/{owner}/{repo}", {
        owner,
        repo: repoName,
      });
      const defaultBranch = meta.data.default_branch;
      const head = await octokit.request("GET /repos/{owner}/{repo}/branches/{branch}", {
        owner,
        repo: repoName,
        branch: defaultBranch,
      });

      const wouldExceed = ownerUser ? activeCount >= planLimits.repos : false;

      await upsertRepo({
        installationId: installationRowId,
        fullName: r.full_name,
        defaultBranch,
        overLimit: wouldExceed,
        initialDocProfile,
      });

      if (wouldExceed) {
        // Skip the init — the user needs to upgrade or disconnect another
        // repo before this one runs. The repo row exists so it shows up
        // in the dashboard with the over-limit indicator.
        continue;
      }

      activeCount += 1;
      await inngest.send({
        name: "github/repo-changed",
        data: {
          installationId: githubInstallationId,
          repoFullName: r.full_name,
          defaultBranch,
          fromSha: "",
          toSha: head.data.commit.sha,
          fullRebuild: true,
        },
      });
      queued.push(r.full_name);
    } catch (err) {
      console.error("[gendocs webhook] failed to enqueue init for", r.full_name, err);
    }
  }

  return queued;
}

interface AnyPayload {
  action?: string;
  ref?: string;
  before?: string;
  after?: string;
  repository?: {
    full_name: string;
    default_branch: string;
  };
  installation?: {
    id: number;
    account?: {
      login?: string;
      type?: string;
    };
  };
  repositories?: Array<{ full_name: string; name: string }>;
  repositories_added?: Array<{ full_name: string; name: string }>;
  repositories_removed?: Array<{ full_name: string; name: string }>;
}
