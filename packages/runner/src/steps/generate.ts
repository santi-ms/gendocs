import { promises as fs } from "node:fs";
import path from "node:path";

import type {
  AffectedDoc,
  ChangeSet,
  DocChange,
  DocPatch,
  GendocsConfig,
  RepoIndex,
} from "@gendocs/core";

import { shortHash } from "../lib/hash";
import { shortId } from "../lib/ids";
import type { Logger } from "../lib/logger";
import { createLlmClient, type LlmClient } from "../llm/client";
import { buildPerDocPrompt, buildRepoContext, SYSTEM_INSTRUCTIONS } from "../llm/prompts";

interface GenerateArgs {
  absoluteRepoPath: string;
  index: RepoIndex;
  changeSet: ChangeSet;
  config: GendocsConfig;
  logger: Logger;
  forceMock?: boolean;
}

interface AggregateUsage {
  inputTokens: number;
  outputTokens: number;
  cacheCreationTokens: number;
  cacheReadTokens: number;
}

const DEFAULT_MODEL = "claude-sonnet-4-6";

export async function runGenerate(args: GenerateArgs): Promise<DocPatch> {
  const { absoluteRepoPath, index, changeSet, config, logger, forceMock } = args;
  const llm = createLlmClient({ forceMock });
  const model = config.model?.name ?? DEFAULT_MODEL;

  logger.start(
    "generating",
    `${changeSet.affectedDocs.length} doc(s) [mode=${llm.mode}, model=${model}]`,
  );

  const t0 = Date.now();
  const before = await loadCurrentDocs(absoluteRepoPath, changeSet.affectedDocs);
  const repoContext = await buildRepoContext({ index, config, absoluteRepoPath });
  const usage: AggregateUsage = {
    inputTokens: 0,
    outputTokens: 0,
    cacheCreationTokens: 0,
    cacheReadTokens: 0,
  };

  const changes: DocChange[] = [];

  for (const target of changeSet.affectedDocs) {
    const beforeContent = before.get(target.docPath);

    if (target.action === "delete") {
      changes.push({
        docPath: target.docPath,
        kind: "delete",
        before: beforeContent,
        rationale: target.reason,
      });
      logger.progress("generating", `delete ${target.docPath}`);
      continue;
    }

    try {
      const afterContent = await renderDoc({
        absoluteRepoPath,
        target,
        currentDoc: beforeContent,
        index,
        changeSet,
        config,
        llm,
        model,
        repoContext,
        accumulator: usage,
      });

      changes.push({
        docPath: target.docPath,
        kind: target.action === "create" ? "create" : "update",
        before: beforeContent,
        after: afterContent,
        rationale: target.reason,
      });
      logger.progress("generating", `${target.action} ${target.docPath}`);
    } catch (err) {
      logger.fail("generating", `failed on ${target.docPath}`, err);
      throw err;
    }
  }

  const summary = buildSummary(changes);
  const totalTokens = usage.inputTokens + usage.outputTokens;
  const cacheNote =
    usage.cacheReadTokens > 0
      ? ` (cache hit: ${usage.cacheReadTokens} tokens)`
      : usage.cacheCreationTokens > 0
        ? ` (cache write: ${usage.cacheCreationTokens} tokens)`
        : "";

  const patch: DocPatch = {
    jobId: `job_${shortId(4)}`,
    fromSha: changeSet.fromSha,
    toSha: changeSet.toSha,
    summary,
    changes,
    metadata: {
      tokensUsed: totalTokens,
      durationMs: Date.now() - t0,
      model,
      cost: estimateCost(model, usage),
    },
  };

  logger.done(
    "generating",
    `Patch: ${changes.length} change(s), ${totalTokens} tokens${cacheNote}`,
  );
  return patch;
}

interface RenderArgs {
  absoluteRepoPath: string;
  target: AffectedDoc;
  currentDoc: string | undefined;
  index: RepoIndex;
  changeSet: ChangeSet;
  config: GendocsConfig;
  llm: LlmClient;
  model: string;
  repoContext: string;
  accumulator: AggregateUsage;
}

async function renderDoc(args: RenderArgs): Promise<string> {
  const perDocPrompt = await buildPerDocPrompt({
    absoluteRepoPath: args.absoluteRepoPath,
    doc: args.target,
    currentDoc: args.currentDoc,
    fileChanges: args.changeSet.fileChanges,
    changeSet: args.changeSet,
  });

  const result = await args.llm.generate({
    systemInstructions: SYSTEM_INSTRUCTIONS,
    repoContext: args.repoContext,
    perDocPrompt,
    model: args.model,
  });

  args.accumulator.inputTokens += result.usage.inputTokens;
  args.accumulator.outputTokens += result.usage.outputTokens;
  args.accumulator.cacheCreationTokens += result.usage.cacheCreationTokens;
  args.accumulator.cacheReadTokens += result.usage.cacheReadTokens;

  const body = stripStrayFrontmatter(result.body);
  const existing = parseExistingFrontmatter(args.currentDoc);
  const frontmatter = buildFrontmatter({
    target: args.target,
    body,
    config: args.config,
    changeSet: args.changeSet,
    existing,
  });
  return `${frontmatter}\n${body.trimStart()}\n`;
}

/* ---------- Frontmatter ---------- */

interface ExistingFrontmatter {
  title: string | null;
  source: string[] | null;
}

interface FrontmatterArgs {
  target: AffectedDoc;
  body: string;
  config: GendocsConfig;
  changeSet: ChangeSet;
  existing: ExistingFrontmatter | null;
}

function buildFrontmatter({ target, body, config, changeSet, existing }: FrontmatterArgs): string {
  // Source-glob priority:
  //   1. Existing doc's frontmatter (preserve on update)
  //   2. Explicit globs set by the planner (typical for init)
  //   3. LCP-derived from trigger files (last resort)
  const sourceGlobs =
    (existing?.source && existing.source.length > 0 && existing.source) ||
    (target.sourceGlobs && target.sourceGlobs.length > 0 && target.sourceGlobs) ||
    deriveGlobsFromFiles(target.triggerFiles, config);

  // Title-priority: existing > derived from path.
  const title = existing?.title ?? deriveTitle(target.docPath);

  const lines = [
    "---",
    `title: ${quote(title)}`,
    `source:`,
    ...sourceGlobs.map((g) => `  - ${quote(g)}`),
    `generated: true`,
    `lastSync:`,
    `  sourceCommit: ${quote(changeSet.toSha)}`,
    `  docHash: ${quote(shortHash(body, 12))}`,
    "---",
  ];
  return lines.join("\n");
}

function deriveTitle(docPath: string): string {
  const base = path.basename(docPath, ".md");
  if (base === "index") return "Overview";
  const cleaned = base.replace(/[-_]+/g, " ").trim();
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
}

/**
 * Last-resort glob derivation from a list of trigger files.
 * Finds the longest common path prefix and emits one `<prefix>/**` glob.
 * Falls back to the union of unique parent dirs if there's no common root.
 */
function deriveGlobsFromFiles(files: string[], config: GendocsConfig): string[] {
  if (files.length === 0) return config.include;

  // Try LCP first.
  const lcp = longestCommonDirPrefix(files);
  if (lcp.length > 0) return [`${lcp}/**`];

  // No common root — emit per-parent-dir globs but collapse descendants.
  const dirs = new Set<string>();
  for (const f of files) {
    const parts = f.split("/");
    if (parts.length === 1) {
      dirs.add(f);
    } else {
      dirs.add(`${parts.slice(0, -1).join("/")}/**`);
    }
  }
  return collapseDescendantGlobs([...dirs]).sort();
}

function longestCommonDirPrefix(files: string[]): string {
  if (files.length === 0) return "";
  const split = (p: string) => {
    const parts = p.split("/");
    parts.pop(); // drop filename
    return parts;
  };
  let prefix = split(files[0]!);
  for (let i = 1; i < files.length; i++) {
    const parts = split(files[i]!);
    let j = 0;
    while (j < prefix.length && j < parts.length && prefix[j] === parts[j]) j++;
    prefix = prefix.slice(0, j);
    if (prefix.length === 0) break;
  }
  return prefix.join("/");
}

/** Drop globs whose prefix is already covered by another glob in the list. */
function collapseDescendantGlobs(globs: string[]): string[] {
  const prefixes = globs
    .filter((g) => g.endsWith("/**"))
    .map((g) => g.slice(0, -3));
  return globs.filter((g) => {
    if (!g.endsWith("/**")) return true;
    const own = g.slice(0, -3);
    return !prefixes.some((p) => p !== own && own.startsWith(`${p}/`));
  });
}

/**
 * Parse the YAML frontmatter from an existing doc — best-effort, hand-rolled
 * to avoid pulling gray-matter's full machinery here. Returns null if the
 * doc has no frontmatter or the frontmatter is malformed.
 */
function parseExistingFrontmatter(content: string | undefined): ExistingFrontmatter | null {
  if (!content) return null;
  const match = content.match(/^---\n([\s\S]*?)\n---/);
  if (!match) return null;
  const yaml = match[1] ?? "";

  const titleMatch = yaml.match(/^title:\s*(.+)$/m);
  const title = titleMatch ? unquoteYaml(titleMatch[1]!.trim()) : null;

  const source: string[] = [];
  const sourceLineIdx = yaml.split("\n").findIndex((l) => /^source:\s*$/.test(l));
  if (sourceLineIdx >= 0) {
    const lines = yaml.split("\n").slice(sourceLineIdx + 1);
    for (const line of lines) {
      const m = line.match(/^\s+-\s+(.+)$/);
      if (m) source.push(unquoteYaml(m[1]!.trim()));
      else if (line.trim() && !line.startsWith(" ")) break;
    }
  }

  return {
    title,
    source: source.length > 0 ? source : null,
  };
}

function unquoteYaml(raw: string): string {
  if ((raw.startsWith('"') && raw.endsWith('"')) || (raw.startsWith("'") && raw.endsWith("'"))) {
    return raw.slice(1, -1);
  }
  return raw;
}

function quote(value: string): string {
  return JSON.stringify(value);
}

/**
 * Models occasionally ignore the "no frontmatter" instruction and prepend a
 * `---` block anyway. Strip it so we don't end up with two frontmatter blocks.
 */
function stripStrayFrontmatter(body: string): string {
  const trimmed = body.trimStart();
  if (!trimmed.startsWith("---")) return body;
  const closing = trimmed.indexOf("\n---", 3);
  if (closing < 0) return body;
  return trimmed.slice(closing + 4).trimStart();
}

/* ---------- Misc ---------- */

async function loadCurrentDocs(
  repoPath: string,
  affected: AffectedDoc[],
): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  for (const a of affected) {
    const abs = path.join(repoPath, a.docPath);
    try {
      const raw = await fs.readFile(abs, "utf8");
      out.set(a.docPath, raw);
    } catch {
      // file doesn't exist yet — fine for create
    }
  }
  return out;
}

function buildSummary(changes: DocChange[]): string {
  const created = changes.filter((c) => c.kind === "create").length;
  const updated = changes.filter((c) => c.kind === "update").length;
  const deleted = changes.filter((c) => c.kind === "delete").length;
  const parts = [];
  if (created) parts.push(`${created} created`);
  if (updated) parts.push(`${updated} updated`);
  if (deleted) parts.push(`${deleted} deleted`);
  return parts.length > 0 ? `Doc patch: ${parts.join(", ")}` : "No doc changes";
}

/**
 * Rough USD cost estimate. Sonnet 4.6 prices: $3/M input, $15/M output.
 * Cached reads cost ~10% of input. Cache writes cost 1.25x input.
 */
function estimateCost(model: string, u: AggregateUsage): number {
  if (!model.includes("sonnet")) return 0; // unknown — leave at 0 instead of lying
  const inputCost = (u.inputTokens / 1_000_000) * 3;
  const outputCost = (u.outputTokens / 1_000_000) * 15;
  const cacheReadCost = (u.cacheReadTokens / 1_000_000) * 0.3;
  const cacheWriteCost = (u.cacheCreationTokens / 1_000_000) * 3.75;
  return Number((inputCost + outputCost + cacheReadCost + cacheWriteCost).toFixed(4));
}
