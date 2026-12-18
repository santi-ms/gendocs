import { promises as fs } from "node:fs";
import path from "node:path";

import type { DocPatch } from "@gendocs/core";

import type { Logger } from "../lib/logger";

export async function runWrite(args: {
  absoluteRepoPath: string;
  patch: DocPatch;
  logger: Logger;
}): Promise<void> {
  const { absoluteRepoPath, patch, logger } = args;
  logger.start("writing", `${patch.changes.length} change(s) to disk`);

  for (const change of patch.changes) {
    const abs = path.join(absoluteRepoPath, change.docPath);

    if (change.kind === "delete") {
      try {
        await fs.unlink(abs);
        logger.progress("writing", `deleted ${change.docPath}`);
      } catch (err) {
        if ((err as NodeJS.ErrnoException).code !== "ENOENT") throw err;
      }
      continue;
    }

    if (change.after === undefined) {
      // create / update without content shouldn't happen but guard just in case
      continue;
    }

    await fs.mkdir(path.dirname(abs), { recursive: true });
    await fs.writeFile(abs, change.after, "utf8");
    logger.progress(
      "writing",
      `${change.kind === "create" ? "created" : "updated"} ${change.docPath}`,
    );
  }

  logger.done("writing", "Patch applied");
}
