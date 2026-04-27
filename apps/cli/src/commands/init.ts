import pc from "picocolors";

import { createLogger, runInit } from "@gendocs/runner";
import type { DocPatch } from "@gendocs/core";

import { shortId } from "../lib/short-id";

export interface InitOptions {
  jsonOutput?: boolean;
  dryRun?: boolean;
}

export async function commandInit(repoPath: string, opts: InitOptions): Promise<number> {
  const jobId = `cli_${shortId()}`;
  const logger = createLogger(jobId, opts.jsonOutput ? "json" : "human");

  try {
    const { patch } = await runInit({
      repoPath,
      logger,
      dryRun: opts.dryRun,
    });
    if (opts.dryRun) printDryRun(patch, !!opts.jsonOutput);
    return 0;
  } catch (err) {
    logger.fail("failed", "init failed", err);
    return 2;
  }
}

function printDryRun(patch: DocPatch, jsonMode: boolean) {
  if (jsonMode) return;
  process.stdout.write("\n" + pc.bold("Planned changes") + "\n");
  for (const c of patch.changes) {
    const tag =
      c.kind === "create"
        ? pc.green("+ create")
        : c.kind === "update"
          ? pc.cyan("~ update")
          : pc.red("- delete");
    process.stdout.write(`  ${tag}  ${c.docPath}\n`);
  }
  process.stdout.write(`\n${pc.dim(patch.summary)}\n`);
}
