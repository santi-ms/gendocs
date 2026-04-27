import { detectRepoLanguage, runInit, runUpdate } from "@gendocs/runner";
import type { DocLanguage } from "@gendocs/core";

import { findRepoByFullName, setRepoLanguage } from "@/lib/db/repository";
import { completeJob, startJob } from "@/lib/db/repository";
import { getInstallationOctokit, getInstallationToken } from "@/lib/github/app";
import { cleanupRepo, cloneRepoAtSha } from "@/lib/github/clone";
import { pushAndOpenPR } from "@/lib/github/pr";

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

    if (repoRow) {
      await startJob({
        repoId: repoRow.id,
        inngestRunId: runId,
        kind: fullRebuild ? "init" : "update",
        fromSha: fromSha || null,
        toSha,
      });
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

          const { patch } =
            fullRebuild || !fromSha
              ? await runInit({ repoPath, persistArtifacts: false, languageOverride })
              : await runUpdate({
                  repoPath,
                  fromSha,
                  toSha,
                  persistArtifacts: false,
                  languageOverride,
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
