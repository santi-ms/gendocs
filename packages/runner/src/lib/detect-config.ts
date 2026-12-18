import { promises as fs } from "node:fs";
import path from "node:path";

import { DEFAULT_CONFIG, type GendocsConfig } from "@gendocs/core";

/**
 * Heuristically infer a sensible `gendocs.config.json` for a repo when the
 * user hasn't committed one. Used by both the CLI and the SaaS runner so
 * customers don't need to write the config themselves before the first run.
 *
 * The returned config is a sane default — users can override it later by
 * committing their own `gendocs.config.json`.
 */
export async function detectConfig(repoPath: string): Promise<GendocsConfig> {
  const includes = await inferIncludes(repoPath);
  return {
    ...DEFAULT_CONFIG,
    include: includes.length > 0 ? includes : DEFAULT_CONFIG.include,
  };
}

async function inferIncludes(repoPath: string): Promise<string[]> {
  const entries = await safeReadDir(repoPath);
  if (entries.length === 0) return [];

  const dirSet = new Set(entries.filter((e) => e.isDirectory()).map((e) => e.name));
  const includes = new Set<string>();

  // 1. Monorepo layouts. We treat any of these as a strong signal: drill into
  //    each child for source globs.
  for (const monoDir of ["apps", "packages", "services", "modules", "libs"]) {
    if (!dirSet.has(monoDir)) continue;
    const children = await safeReadDir(path.join(repoPath, monoDir));
    for (const child of children) {
      if (!child.isDirectory()) continue;
      // For each child, include conventional source folders if present.
      const childPath = path.join(repoPath, monoDir, child.name);
      const sub = await safeReadDir(childPath);
      const subDirs = new Set(sub.filter((s) => s.isDirectory()).map((s) => s.name));
      for (const sourceDir of ["src", "app", "lib", "pages"]) {
        if (subDirs.has(sourceDir)) {
          includes.add(`${monoDir}/${child.name}/${sourceDir}/**`);
        }
      }
      // Fallback: if no conventional source dir, include the whole child but
      // exclude the typical non-source folders via the exclude list.
      if (
        !["src", "app", "lib", "pages"].some((d) => subDirs.has(d)) &&
        sub.some((s) => s.isFile())
      ) {
        includes.add(`${monoDir}/${child.name}/**`);
      }
    }
  }

  // 2. Single-app layouts. If we already detected a monorepo, skip these.
  if (includes.size === 0) {
    for (const sourceDir of ["src", "app", "lib", "pages"]) {
      if (dirSet.has(sourceDir)) {
        includes.add(`${sourceDir}/**`);
      }
    }
  }

  return [...includes].sort();
}

async function safeReadDir(
  p: string,
): Promise<{ name: string; isDirectory(): boolean; isFile(): boolean }[]> {
  try {
    return await fs.readdir(p, { withFileTypes: true });
  } catch {
    return [];
  }
}
