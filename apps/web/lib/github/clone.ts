import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { simpleGit } from "simple-git";

/**
 * Shallow-clone a repo at a specific SHA into a fresh tmp directory using
 * an installation access token for auth. Returns the absolute path.
 *
 * NOTE: We use a shallow fetch (depth: 50) because we need history for
 * the diff between fromSha and toSha — `depth: 1` would break `git diff`.
 */
export async function cloneRepoAtSha(args: {
  repoFullName: string; // e.g. "santi-ms/DocuLex"
  sha: string;
  installationToken: string;
}): Promise<string> {
  const { repoFullName, sha, installationToken } = args;

  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "gendocs-"));
  const repoUrl = `https://x-access-token:${installationToken}@github.com/${repoFullName}.git`;

  // Clone with enough history to resolve fromSha..toSha diffs.
  await simpleGit().clone(repoUrl, tmpDir, ["--depth", "50", "--no-single-branch"]);

  // Make sure we're at the requested SHA. If clone defaulted to HEAD of
  // the default branch and `sha` is the same commit, this is a no-op.
  await simpleGit(tmpDir).checkout(sha);

  return tmpDir;
}

export async function cleanupRepo(repoPath: string): Promise<void> {
  await fs.rm(repoPath, { recursive: true, force: true });
}
