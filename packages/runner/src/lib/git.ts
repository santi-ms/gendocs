import { promises as fs } from "node:fs";
import path from "node:path";
import { simpleGit, type SimpleGit } from "simple-git";

import type { FileChange, FileChangeKind } from "@gendocs/core";

export class GitError extends Error {
  override name = "GitError" as const;
}

export async function ensureGitRepo(repoPath: string): Promise<SimpleGit> {
  try {
    await fs.access(path.join(repoPath, ".git"));
  } catch {
    throw new GitError(`Not a git repository: ${repoPath}`);
  }
  return simpleGit(repoPath);
}

export async function currentSha(git: SimpleGit): Promise<string> {
  const sha = (await git.revparse(["HEAD"])).trim();
  return sha;
}

export async function shortSha(git: SimpleGit, sha: string): Promise<string> {
  return (await git.revparse(["--short", sha])).trim();
}

/**
 * List file changes between two SHAs as FileChange[].
 * Captures unified diffs per file.
 */
export async function listChanges(
  git: SimpleGit,
  fromSha: string,
  toSha: string,
): Promise<FileChange[]> {
  // Use --name-status to detect adds/modifies/deletes/renames.
  const raw = await git.raw([
    "diff",
    "--name-status",
    "-M", // detect renames
    `${fromSha}..${toSha}`,
  ]);

  const lines = raw.split("\n").filter(Boolean);
  const changes: FileChange[] = [];

  for (const line of lines) {
    const parts = line.split("\t");
    const code = parts[0]!;
    const kind = mapStatus(code);
    let oldPath: string | undefined;
    let newPath: string;
    if (code.startsWith("R") && parts.length >= 3) {
      oldPath = parts[1];
      newPath = parts[2]!;
    } else {
      newPath = parts[1]!;
    }

    const diff = await safeFileDiff(git, fromSha, toSha, newPath, oldPath);
    changes.push({
      path: newPath,
      changeKind: kind,
      oldPath,
      diff,
    });
  }
  return changes;
}

function mapStatus(code: string): FileChangeKind {
  if (code === "A") return "added";
  if (code === "D") return "deleted";
  if (code.startsWith("R")) return "renamed";
  return "modified";
}

async function safeFileDiff(
  git: SimpleGit,
  fromSha: string,
  toSha: string,
  newPath: string,
  oldPath: string | undefined,
): Promise<string> {
  try {
    const args = ["diff", `${fromSha}..${toSha}`, "--", oldPath ?? newPath];
    if (oldPath && oldPath !== newPath) args.push(newPath);
    return await git.raw(args);
  } catch {
    return "";
  }
}

export async function readFileAtSha(
  git: SimpleGit,
  sha: string,
  filePath: string,
): Promise<string | null> {
  try {
    return await git.show([`${sha}:${filePath}`]);
  } catch {
    return null;
  }
}
