import pc from "picocolors";

import { createLogger, runUpdate } from "@gendocs/runner";
import type { DocPatch } from "@gendocs/core";

import { shortId } from "../lib/short-id";

export interface UpdateOptions {
  from: string;
  to: string;
  jsonOutput?: boolean;
  dryRun?: boolean;
}

export async function commandUpdate(repoPath: string, opts: UpdateOptions): Promise<number> {
  const jobId = `cli_${shortId()}`;
  const logger = createLogger(jobId, opts.jsonOutput ? "json" : "human");

  try {
    const { patch } = await runUpdate({
      repoPath,
      fromSha: opts.from,
      toSha: opts.to,
      logger,
      dryRun: opts.dryRun,
    });
    if (opts.dryRun) printDryRun(patch, !!opts.jsonOutput);
    return 0;
  } catch (err) {
    logger.fail("failed", "update failed", err);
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
