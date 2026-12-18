import { CONFIG_FILENAME, loadConfig } from "../lib/config";
import { shortId } from "../lib/ids";
import { createLogger, type Logger } from "../lib/logger";
import { persistEvents, persistIndex, persistPatch } from "../lib/persistence";
import { createLlmClient, type LlmClient } from "../llm/client";
import { runClone } from "../steps/clone";
import { runGenerate } from "../steps/generate";
import { runIndex } from "../steps/index";
import { buildInitPlan } from "../steps/plan";
import { runWrite } from "../steps/write";
import type { RunResult } from "./types";
import type { DocChange, DocLanguage, DocProfile, GendocsConfig } from "@gendocs/core";
import { applyDocProfileToInitPlan } from "../lib/profile";

export interface RunInitOptions {
  repoPath: string;
  logger?: Logger;
  llmClient?: LlmClient;
  forceMock?: boolean;
  dryRun?: boolean;
  persistArtifacts?: boolean;
  /**
   * Override the doc language regardless of what the repo's
   * `gendocs.config.json` says. SaaS layer passes the resolved value from
   * the `repos.language` row (the user's choice in onboarding).
   */
  languageOverride?: Exclude<DocLanguage, "auto">;
  /**
   * Doc-depth profile. Caps how many pages we generate during init. CLI
   * runs default to `standard` (no filtering). SaaS layer forwards the
   * `repos.doc_profile` column.
   */
  docProfile?: DocProfile;
}

export async function runInit(opts: RunInitOptions): Promise<RunResult> {
  const jobId = `job_${shortId(4)}`;
  const logger = opts.logger ?? createLogger(jobId, "human");
  const llm = opts.llmClient ?? createLlmClient({ forceMock: opts.forceMock });
  const persist = opts.persistArtifacts !== false && !opts.dryRun;

  logger.emit({ step: "queued", status: "started", message: `init ${opts.repoPath}` });

  const { absolutePath, headSha } = await runClone(opts.repoPath, logger);
  const loaded = await loadConfig(absolutePath);
  const inferred = loaded.inferred;
  const config: GendocsConfig = opts.languageOverride
    ? { ...loaded.config, language: opts.languageOverride }
    : loaded.config;
  if (inferred) {
    logger.progress(
      "indexing",
      `No ${CONFIG_FILENAME} — inferred config from repo structure (will be added to PR)`,
    );
  }

  const index = await runIndex({
    absoluteRepoPath: absolutePath,
    commitSha: headSha,
    config,
    logger,
  });
  if (persist) await persistIndex(absolutePath, index);

  const rawChangeSet = buildInitPlan({ index, config });
  const changeSet = applyDocProfileToInitPlan({
    changeSet: rawChangeSet,
    docProfile: opts.docProfile ?? "standard",
  });
  logger.done(
    "planning",
    `${changeSet.affectedDocs.length} doc(s) to create [profile=${opts.docProfile ?? "standard"}]`,
  );

  const patch = await runGenerate({
    absoluteRepoPath: absolutePath,
    index,
    changeSet,
    config,
    logger,
    forceMock: opts.forceMock,
  });

  // If we inferred the config, prepend a synthetic "create" for the config
  // file so the PR includes it. Customers don't have to author the file.
  if (inferred) {
    patch.changes.unshift(buildConfigChange(config));
  }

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

function buildConfigChange(config: GendocsConfig): DocChange {
  return {
    docPath: CONFIG_FILENAME,
    kind: "create",
    after: JSON.stringify(config, null, 2) + "\n",
    rationale:
      "Auto-generated config — edit the include/exclude globs to scope what gendocs documents",
  };
}
