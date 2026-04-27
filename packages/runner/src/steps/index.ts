import { promises as fs } from "node:fs";
import path from "node:path";
import { globby } from "globby";

import type { GendocsConfig, IndexedFile, RepoIndex } from "@gendocs/core";

import { sha256, shortHash } from "../lib/hash";
import { languageFromExt } from "../lib/language";
import type { Logger } from "../lib/logger";

const MAX_INDEX_SIZE_BYTES = 512 * 1024; // skip indexing >512KB files (likely generated/binary)

export async function runIndex(args: {
  absoluteRepoPath: string;
  commitSha: string;
  config: GendocsConfig;
  logger: Logger;
}): Promise<RepoIndex> {
  const { absoluteRepoPath, commitSha, config, logger } = args;

  logger.start("indexing", "Walking files");

  const matches = await globby(config.include, {
    cwd: absoluteRepoPath,
    ignore: config.exclude,
    dot: false,
    onlyFiles: true,
    gitignore: true,
  });

  const files: IndexedFile[] = [];
  let skipped = 0;

  for (const rel of matches.sort()) {
    const abs = path.join(absoluteRepoPath, rel);
    try {
      const stat = await fs.stat(abs);
      if (!stat.isFile()) continue;

      const ext = path.extname(rel);
      const language = languageFromExt(ext);

      // Skip oversized or binary files for indexing.
      if (language === "binary" || stat.size > MAX_INDEX_SIZE_BYTES) {
        skipped++;
        continue;
      }

      const content = await fs.readFile(abs);
      files.push({
        path: normalizePath(rel),
        language,
        hash: sha256(content),
        size: stat.size,
      });
    } catch {
      skipped++;
    }
  }

  if (skipped > 0) {
    logger.progress("indexing", `Skipped ${skipped} oversized or unreadable files`);
  }

  const repoId = shortHash(absoluteRepoPath);
  const index: RepoIndex = {
    repoId,
    commitSha,
    generatedAt: new Date().toISOString(),
    config,
    files,
    symbols: [],
  };

  logger.done("indexing", `Indexed ${files.length} files`);
  return index;
}

function normalizePath(p: string): string {
  return p.split(path.sep).join("/");
}
