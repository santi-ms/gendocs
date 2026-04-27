import { promises as fs } from "node:fs";
import path from "node:path";
import type { SimpleGit } from "simple-git";

import { ensureGitRepo, currentSha } from "../lib/git";
import type { Logger } from "../lib/logger";

/**
 * Phase 0 "clone" step. With a local path, this just validates that:
 *  - The directory exists.
 *  - It contains a .git folder (i.e., is a git repo).
 *  - We can resolve HEAD.
 *
 * Future phases will fetch / checkout when running against a remote.
 */
export async function runClone(
  repoPath: string,
  logger: Logger,
): Promise<{ git: SimpleGit; absolutePath: string; headSha: string }> {
  logger.start("cloning", `Validating ${repoPath}`);

  const absolutePath = path.resolve(repoPath);
  try {
    const stat = await fs.stat(absolutePath);
    if (!stat.isDirectory()) {
      throw new Error(`Path is not a directory: ${absolutePath}`);
    }
  } catch (err) {
    logger.fail("cloning", `Path inaccessible: ${absolutePath}`, err);
    throw err;
  }

  let git: SimpleGit;
  try {
    git = await ensureGitRepo(absolutePath);
  } catch (err) {
    logger.fail("cloning", `Not a git repository`, err);
    throw err;
  }

  const headSha = await currentSha(git);
  logger.done("cloning", `HEAD ${headSha.slice(0, 7)}`);
  return { git, absolutePath, headSha };
}
