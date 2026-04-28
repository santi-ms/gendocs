import { loadConfig } from "../lib/config";
import { shortId } from "../lib/ids";
import { createLogger, type Logger } from "../lib/logger";
import { persistEvents, persistIndex, persistPatch } from "../lib/persistence";
import { createLlmClient, type LlmClient } from "../llm/client";
import { runClone } from "../steps/clone";
import { runDiff } from "../steps/diff";
import { runGenerate } from "../steps/generate";
import { runIndex } from "../steps/index";
import { runMap } from "../steps/map";
import { runPlan } from "../steps/plan";
import { runWrite } from "../steps/write";
import type { RunResult } from "./types";
import type { DocLanguage, DocProfile, GendocsConfig } from "@gendocs/core";
import { applyDocProfileToUpdate } from "../lib/profile";

export interface RunUpdateOptions {
  repoPath: string;
  fromSha: string;
  toSha: string;
  logger?: Logger;
  llmClient?: LlmClient;
  forceMock?: boolean;
  dryRun?: boolean;
  persistArtifacts?: boolean;
  /** See {@link RunInitOptions.languageOverride}. */
  languageOverride?: Exclude<DocLanguage, "auto">;
  /** See {@link RunInitOptions.docProfile}. */
  docProfile?: DocProfile;
}

export async function runUpdate(opts: RunUpdateOptions): Promise<RunResult> {
  const jobId = `job_${shortId(4)}`;
  const logger = opts.logger ?? createLogger(jobId, "human");
  const llm = opts.llmClient ?? createLlmClient({ forceMock: opts.forceMock });
  const persist = opts.persistArtifacts !== false && !opts.dryRun;

  logger.emit({
    step: "queued",
    status: "started",
    message: `update ${opts.repoPath} ${opts.fromSha}..${opts.toSha}`,
  });

  const { git, absolutePath } = await runClone(opts.repoPath, logger);
  const loaded = await loadConfig(absolutePath);
  const config: GendocsConfig = opts.languageOverride
    ? { ...loaded.config, language: opts.languageOverride }
    : loaded.config;

  const index = await runIndex({
    absoluteRepoPath: absolutePath,
    commitSha: opts.toSha,
    config,
    logger,
  });
  if (persist) await persistIndex(absolutePath, index);

  const docMap = await runMap({ absoluteRepoPath: absolutePath, config, logger });
  const { fileChanges } = await runDiff({
    git,
    fromSha: opts.fromSha,
    toSha: opts.toSha,
    logger,
  });

  const rawChangeSet = await runPlan({
    fileChanges,
    fromSha: opts.fromSha,
    toSha: opts.toSha,
    docMap,
    config,
    logger,
  });
  const changeSet = applyDocProfileToUpdate({
    changeSet: rawChangeSet,
    docProfile: opts.docProfile ?? "standard",
    outputDir: config.output.dir,
  });

  const patch = await runGenerate({
    absoluteRepoPath: absolutePath,
    index,
    changeSet,
    config,
    logger,
    forceMock: opts.forceMock,
  });

  if (opts.dryRun) {
    logger.done("done", `dry-run — ${patch.changes.length} change(s) planned`);
  } else {
    await runWrite({ absoluteRepoPath: absolutePath, patch, logger });
    if (persist) await persistPatch(absolutePath, patch);
    logger.done("done", `${patch.changes.length} change(s) written`);
  }

  if (persist) await persistEvents(absolutePath, logger.events());

  void llm;
  return { patch, events: logger.events() };
}
