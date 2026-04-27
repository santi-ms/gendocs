import { promises as fs } from "node:fs";
import path from "node:path";
import { globby } from "globby";

import type { DocEntry, DocMap, GendocsConfig } from "@gendocs/core";

import { parseFrontmatter } from "../lib/frontmatter";
import type { Logger } from "../lib/logger";

export async function runMap(args: {
  absoluteRepoPath: string;
  config: GendocsConfig;
  logger: Logger;
}): Promise<DocMap> {
  const { absoluteRepoPath, config, logger } = args;

  logger.start("mapping", `Reading ${config.output.dir}`);

  const docDir = path.join(absoluteRepoPath, config.output.dir);
  let exists = true;
  try {
    const stat = await fs.stat(docDir);
    if (!stat.isDirectory()) exists = false;
  } catch {
    exists = false;
  }

  if (!exists) {
    logger.done("mapping", `No ${config.output.dir} yet — empty doc map`);
    return { generatedAt: new Date().toISOString(), entries: [] };
  }

  const matches = await globby("**/*.md", {
    cwd: docDir,
    onlyFiles: true,
  });

  const entries: DocEntry[] = [];
  let withoutFrontmatter = 0;

  for (const rel of matches.sort()) {
    const abs = path.join(docDir, rel);
    try {
      const raw = await fs.readFile(abs, "utf8");
      const { data } = parseFrontmatter(raw);
      if (!data.source || !Array.isArray(data.source) || data.source.length === 0) {
        withoutFrontmatter++;
        continue;
      }
      entries.push({
        docPath: normalizePath(path.join(config.output.dir, rel)),
        title: data.title ?? rel.replace(/\.md$/i, ""),
        description: data.description,
        source: data.source,
        generated: data.generated ?? true,
        lastSync: data.lastSync,
      });
    } catch {
      // skip unreadable
    }
  }

  if (withoutFrontmatter > 0) {
    logger.progress("mapping", `Ignored ${withoutFrontmatter} doc(s) without frontmatter source`);
  }

  logger.done("mapping", `Loaded ${entries.length} doc entries`);
  return { generatedAt: new Date().toISOString(), entries };
}

function normalizePath(p: string): string {
  return p.split(path.sep).join("/");
}
