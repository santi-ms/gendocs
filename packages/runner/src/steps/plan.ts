import path from "node:path";
import { minimatch } from "minimatch";

import type {
  AffectedDoc,
  ChangeSet,
  DocAction,
  DocMap,
  FileChange,
  GendocsConfig,
  RepoIndex,
} from "@gendocs/core";

import type { Logger } from "../lib/logger";

interface PlanArgs {
  fileChanges: FileChange[];
  fromSha: string;
  toSha: string;
  docMap: DocMap;
  config: GendocsConfig;
  logger: Logger;
}

/**
 * Cross fileChanges with the DocMap to figure out which docs are affected.
 * For Phase 0:
 *  - A doc is affected if any of its `source` globs match a changed file.
 *  - Action: existing entry -> "update". (Creates and deletes are handled
 *    differently by `init`, not here.)
 *  - Significance is set to "minor" for now; LLM-based heuristics come later.
 */
export async function runPlan(args: PlanArgs): Promise<ChangeSet> {
  const { fileChanges, fromSha, toSha, docMap, logger } = args;

  logger.start("planning", "Cross-referencing changes with doc map");

  const affected: AffectedDoc[] = [];

  for (const entry of docMap.entries) {
    const matchedTriggerFiles = fileChanges
      .filter((c) => entry.source.some((glob) => minimatch(c.path, glob, { dot: true })))
      .map((c) => c.path);

    if (matchedTriggerFiles.length === 0) continue;

    const action: DocAction = "update";
    affected.push({
      docPath: entry.docPath,
      triggerFiles: matchedTriggerFiles,
      action,
      reason: describeReason(action, matchedTriggerFiles),
    });
  }

  // Mark significance on each FileChange (very rough heuristic for now).
  const annotated = fileChanges.map((c) => ({ ...c, significance: classify(c) }));

  const changeSet: ChangeSet = {
    fromSha,
    toSha,
    fileChanges: annotated,
    affectedDocs: affected,
  };

  logger.done("planning", `${affected.length} doc(s) affected`);
  return changeSet;
}

function describeReason(action: DocAction, files: string[]): string {
  const sample = files
    .slice(0, 3)
    .map((f) => path.basename(f))
    .join(", ");
  const more = files.length > 3 ? ` and ${files.length - 3} more` : "";
  return `${action} due to changes in ${sample}${more}`;
}

function classify(change: FileChange): "cosmetic" | "minor" | "significant" {
  if (change.changeKind === "renamed" && !change.diff.trim()) return "cosmetic";
  const lines = change.diff.split("\n").filter((l) => l.startsWith("+") || l.startsWith("-"));
  if (lines.length <= 4) return "cosmetic";
  if (lines.length <= 30) return "minor";
  return "significant";
}

/**
 * Names that almost always indicate a monorepo layout. When a top-level dir
 * matches, we drill into level-2 to produce one doc per package/app instead
 * of cramming everything into a single mega-doc.
 */
const MONOREPO_DIR_NAMES = new Set(["apps", "packages", "services", "modules", "libs"]);

interface DirGroup {
  /** Path segments from the repo root, e.g. ["apps", "api"]. */
  segments: string[];
  files: string[];
}

/**
 * Build an "init" plan: synthesize affected docs from RepoIndex.
 *
 * Strategy:
 *  1. Group files by top-level directory.
 *  2. For each group, decide if it's "monorepo-shaped" — name in
 *     MONOREPO_DIR_NAMES, or has multiple sub-directories AND >30 files.
 *     If so, drill in one level and emit one doc per level-2 directory.
 *  3. Emit an overview doc with a narrow source glob so it doesn't
 *     regenerate on every code change.
 */
export function buildInitPlan(args: { index: RepoIndex; config: GendocsConfig }): ChangeSet {
  const { index, config } = args;

  // Group by top-level dir.
  const topGroups = new Map<string, string[]>();
  for (const file of index.files) {
    const parts = file.path.split("/");
    if (parts.length < 2) continue;
    const top = parts[0]!;
    const arr = topGroups.get(top) ?? [];
    arr.push(file.path);
    topGroups.set(top, arr);
  }

  const affected: AffectedDoc[] = [];

  // Overview — narrow source so it doesn't regenerate on every code change.
  affected.push({
    docPath: normalize(`${config.output.dir}/index.md`),
    triggerFiles: pickOverviewSamples(index.files),
    sourceGlobs: ["*.md", "package.json", "pnpm-workspace.yaml", "turbo.json", "*.config.*"],
    action: "create",
    reason: "Project overview",
  });

  for (const [topDir, topFiles] of [...topGroups.entries()].sort()) {
    const groups = isMonorepoShaped(topDir, topFiles)
      ? splitByLevel2(topDir, topFiles)
      : [{ segments: [topDir], files: topFiles }];

    for (const g of groups) {
      const slug = g.segments.join("/");
      affected.push({
        docPath: normalize(`${config.output.dir}/${slug}.md`),
        triggerFiles: g.files,
        sourceGlobs: [`${slug}/**`],
        action: "create",
        reason: `Documents the ${slug}/ subtree`,
      });
    }
  }

  return {
    fromSha: index.commitSha,
    toSha: index.commitSha,
    fileChanges: [],
    affectedDocs: affected,
  };
}

function isMonorepoShaped(topDir: string, files: string[]): boolean {
  if (MONOREPO_DIR_NAMES.has(topDir)) return true;
  // Heuristic for non-conventional monorepos: many files spread across
  // multiple sub-dirs.
  if (files.length < 30) return false;
  const subDirs = new Set<string>();
  for (const f of files) {
    const parts = f.split("/");
    if (parts.length >= 3) subDirs.add(parts[1]!);
  }
  return subDirs.size >= 3;
}

function splitByLevel2(topDir: string, files: string[]): DirGroup[] {
  const groups = new Map<string, string[]>();
  const orphans: string[] = []; // files directly under topDir with no sub-dir

  for (const f of files) {
    const parts = f.split("/");
    if (parts.length < 3) {
      orphans.push(f);
    } else {
      const sub = parts[1]!;
      const arr = groups.get(sub) ?? [];
      arr.push(f);
      groups.set(sub, arr);
    }
  }

  const out: DirGroup[] = [...groups.entries()]
    .sort()
    .map(([sub, files]) => ({ segments: [topDir, sub], files }));

  // Roll orphans into the topDir's own doc so we don't lose them.
  if (orphans.length > 0) {
    out.unshift({ segments: [topDir], files: orphans });
  }
  return out;
}

/**
 * Pick a small set of representative files for the overview prompt — top-level
 * configs and any README. The full file index lives in the cached repo
 * context, so this just gives the model concrete content to read.
 */
function pickOverviewSamples(files: { path: string }[]): string[] {
  const interesting: string[] = [];
  for (const f of files) {
    const base = f.path.split("/").pop() ?? "";
    const isTopLevel = !f.path.includes("/");
    if (isTopLevel && /^(readme|package\.json|tsconfig|turbo\.json|pnpm-workspace)/i.test(base)) {
      interesting.push(f.path);
    }
  }
  if (interesting.length > 0) return interesting.slice(0, 8);
  // Fallback: shallow slice of the index.
  return files.slice(0, 12).map((f) => f.path);
}

function normalize(p: string): string {
  return p.split(path.sep).join("/");
}
