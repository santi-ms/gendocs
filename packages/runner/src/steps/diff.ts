import type { SimpleGit } from "simple-git";

import type { ChangeSet, FileChange } from "@gendocs/core";

import { listChanges } from "../lib/git";
import type { Logger } from "../lib/logger";

export async function runDiff(args: {
  git: SimpleGit;
  fromSha: string;
  toSha: string;
  logger: Logger;
}): Promise<{ fileChanges: FileChange[]; partialChangeSet: Pick<ChangeSet, "fromSha" | "toSha"> }> {
  const { git, fromSha, toSha, logger } = args;

  logger.start("diffing", `${fromSha.slice(0, 7)}..${toSha.slice(0, 7)}`);
  const fileChanges = await listChanges(git, fromSha, toSha);
  logger.done("diffing", `${fileChanges.length} file changes`);

  return {
    fileChanges,
    partialChangeSet: { fromSha, toSha },
  };
}
