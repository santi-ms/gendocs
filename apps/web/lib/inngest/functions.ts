import { detectRepoLanguage, runInit, runUpdate } from "@gendocs/runner";
import type { DocLanguage } from "@gendocs/core";

import {
  addCostToCurrentPeriod,
  completeJob,
  ensureCurrentUsagePeriod,
  findRepoByFullName,
  findUserForRepo,
  setRepoLanguage,
  startJob,
} from "@/lib/db/repository";
import { sendPrOpenedEmail } from "@/lib/email/notify";
import { getAppUrl } from "@/lib/auth/urls";
import { getInstallationOctokit, getInstallationToken } from "@/lib/github/app";
import { cleanupRepo, cloneRepoAtSha } from "@/lib/github/clone";
import { pushAndOpenPR } from "@/lib/github/pr";
import { isOverCapacity, PLAN_LIMITS } from "@/lib/plans";

import { inngest } from "./client";

type ConcreteLanguage = Exclude<DocLanguage, "auto">;

const BRANCH_NAME = "gendocs/auto-update";

export const docUpdateFn = inngest.createFunction(
  {
    id: "doc-update",
    name: "Doc update",
    retries: 2,
  },
  { event: "github/repo-changed" },
  async ({ event, step, logger, runId }) => {
    const { installationId, repoFullName, defaultBranch, fromSha, toSha, fullRebuild } =
      event.data;

    // Look up the repo row so we can attach jobs to it. If the repo isn't in
    // our DB yet (e.g. webhook arrived before the install event was processed),
    // we still run — but skip job tracking.
    const repoRow = await findRepoByFullName(repoFullName);
    const ownerUser = await findUserForRepo(repoFullName);

    if (repoRow) {
      await startJob({
        repoId: repoRow.id,
        inngestRunId: runId,
        kind: fullRebuild ? "init" : "update",
        fromSha: fromSha || null,
        toSha,
      });
    }

    // ── Plan gates ─────────────────────────────────────────────────────────
    // User paused the repo → skip silently with an explanatory reason.
    if (repoRow?.pausedAt) {
      logger.info({ repoFullName }, "skipping: repo paused by user");
      await completeJob({
        inngestRunId: runId,
        status: "skipped",
        skipReason: "repo-paused",
      });
      return { skipped: true as const, reason: "repo-paused" };
    }
    // Repo flagged over the plan's repo cap → skip with a stable reason.
    if (repoRow?.overLimit) {
      logger.info({ repoFullName }, "skipping: repo over plan limit");
      if (repoRow) {
        await completeJob({
          inngestRunId: runId,
          status: "skipped",
          skipReason: "over-repo-limit",
        });
      }
      return { skipped: true as const, reason: "over-repo-limit" };
    }

    // Capacity gate (Claude.ai-style soft cap): if the owner's current
    // month is already at or past their plan's USD budget, refuse new
    // jobs. The job that *crosses* the line is allowed through (we check
    // before the cost is added), so users always see a finished run for
    // the commit that exhausted them.
    if (ownerUser) {
      const period = await ensureCurrentUsagePeriod(ownerUser.id);
      const limits = PLAN_LIMITS[ownerUser.plan];
      if (
        isOverCapacity({
          costUsdAccumulated: period.costUsdAccumulated,
          capacityUsd: limits.capacityUsd,
        })
      ) {
        logger.info({ repoFullName, plan: ownerUser.plan }, "skipping: over capacity");
        if (repoRow) {
          await completeJob({
            inngestRunId: runId,
            status: "skipped",
            skipReason: "over-capacity",
          });
        }
        return { skipped: true as const, reason: "over-capacity" };
      }
    }

    try {
      const result = await step.run("clone-run-push", async () => {
        const installationToken = await getInstallationToken(installationId);
        const octokit = await getInstallationOctokit(installationId);

        logger.info({ repoFullName, fromSha, toSha, fullRebuild }, "starting doc-update");
        const repoPath = await cloneRepoAtSha({
          repoFullName,
          sha: toSha,
          installationToken,
        });

        try {
          // Resolve language: customer's choice in onboarding wins. If `auto`,
          // detect from README and persist the result so we don't redetect.
          let languageOverride: ConcreteLanguage | undefined;
          if (repoRow) {
            if (repoRow.language === "auto") {
              const detected = await detectRepoLanguage(repoPath);
              if (detected !== "auto") {
                await setRepoLanguage(repoRow.id, detected);
                logger.info({ repoFullName, detected }, "detected doc language");
                languageOverride = detected;
              }
            } else {
              languageOverride = repoRow.language as ConcreteLanguage;
            }
          }

          const docProfile = repoRow?.docProfile;
          const { patch } =
            fullRebuild || !fromSha
              ? await runInit({
                  repoPath,
                  persistArtifacts: false,
                  languageOverride,
                  docProfile,
                })
              : await runUpdate({
                  repoPath,
                  fromSha,
                  toSha,
                  persistArtifacts: false,
                  languageOverride,
                  docProfile,
                });

          if (patch.changes.length === 0) {
            return {
              skipped: true as const,
              reason: "no-doc-changes",
              tokensUsed: patch.metadata.tokensUsed,
              cost: patch.metadata.cost ?? null,
            };
          }

          const pr = await pushAndOpenPR({
            repoPath,
            repoFullName,
            defaultBranch,
            branchName: BRANCH_NAME,
            patch,
            installationToken,
            octokit,
          });

          return {
            skipped: false as const,
            prUrl: pr.prUrl,
            prNumber: pr.prNumber,
            created: pr.created,
            changeCount: patch.changes.length,
            tokensUsed: patch.metadata.tokensUsed,
            cost: patch.metadata.cost ?? null,
          };
        } finally {
          await cleanupRepo(repoPath);
        }
      });

      // Persist the outcome on the job row.
      if (repoRow) {
        if (result.skipped) {
          await completeJob({
            inngestRunId: runId,
            status: "skipped",
            tokensUsed: result.tokensUsed,
            costUsd: result.cost,
            skipReason: result.reason,
          });
        } else {
          await completeJob({
            inngestRunId: runId,
            status: "succeeded",
            prNumber: result.prNumber,
            prUrl: result.prUrl,
            tokensUsed: result.tokensUsed,
            costUsd: result.cost,
          });
        }
      }

      // Roll the actual LLM spend into the owner's monthly capacity. We
      // count both succeeded and skipped (skipped jobs that ran prompts
      // before deciding "no changes" still spent tokens). A skipped job
      // that bailed out before the LLM (e.g. no-doc-changes after planning)
      // reports cost=null which we treat as 0.
      if (ownerUser && typeof result.cost === "number" && result.cost > 0) {
        await addCostToCurrentPeriod({ userId: ownerUser.id, costUsd: result.cost });
      }

      // Fire-and-forget PR-opened email. No-ops when the user opted out,
      // when we don't have their email, or when Resend isn't configured.
      if (
        !result.skipped &&
        result.created &&
        result.prUrl &&
        result.prNumber != null &&
        ownerUser?.email &&
        ownerUser.emailNotifications
      ) {
        try {
          await sendPrOpenedEmail({
            to: ownerUser.email,
            repoFullName,
            prNumber: result.prNumber,
            prUrl: result.prUrl,
            changeCount: result.changeCount ?? 0,
            appUrl: getAppUrl(),
          });
        } catch (err) {
          logger.warn({ err }, "PR-opened email failed");
        }
      }

      return result;
    } catch (err) {
      const error = err as Error;
      logger.error({ repoFullName, err: error.message }, "doc-update failed");
      if (repoRow) {
        await completeJob({
          inngestRunId: runId,
          status: "failed",
          error: { message: error.message, stack: error.stack },
        });
      }
      throw err;
    }
  },
);

export const inngestFunctions = [docUpdateFn];
