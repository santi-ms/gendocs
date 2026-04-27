import { promises as fs } from "node:fs";
import path from "node:path";

import type {
  AffectedDoc,
  ChangeSet,
  FileChange,
  GendocsConfig,
  RepoIndex,
} from "@gendocs/core";

const MAX_FILES_PER_DOC = 12;
const MAX_LINES_PER_FILE = 200;
const MAX_FILE_INDEX_ROWS = 200;

export const SYSTEM_INSTRUCTIONS = `You are a technical documentation writer.

Your job is to write Markdown documentation that helps developers understand and use a software repository. The documentation lives inside the repository itself, so it must stay accurate to the code.

Rules:
- Output the Markdown body only. Do NOT include YAML frontmatter — the caller adds it. Do NOT repeat the document title as a heading; start with the first paragraph or H2.
- Be concrete. Reference real symbols, paths, and behavior from the source provided. Never invent APIs, options, or files that are not visible in the input.
- **Use the exact technologies listed under "## Tech stack" in the repository context.** If the dependencies say \`hono\`, write "Hono" — do not call it Express, Express-style, or any other framework. Same for ORMs, frontend frameworks, test runners, etc. The package list in the context is ground truth.
- **Write all prose in the language specified by "Documentation language" in the repository context** (\`en\` = English, \`es\` = Spanish, \`pt\` = Portuguese). Headings, explanations, list items, and any natural-language text must be in that language. Code blocks, identifiers, file paths, command names, and library names stay in their original form regardless of language.
- Group related concepts under H2 / H3 headings. Use lists and short code blocks where they clarify usage.
- Prefer plain, direct language. No marketing tone, no AI-disclaimers, no "in this document we will explore".
- If the source is too thin to write something useful, write a short stub explaining what is in this part of the codebase and what is missing — do not pad.

Audience: developers working in this codebase.`;

export interface RepoContextInputs {
  index: RepoIndex;
  config: GendocsConfig;
  absoluteRepoPath: string;
}

function describeLanguage(lang: string): string {
  switch (lang) {
    case "es":
      return "es (Spanish — escribí toda la prosa en español)";
    case "pt":
      return "pt (Portuguese — escreva toda a prosa em português)";
    case "en":
      return "en (English — write all prose in English)";
    default:
      return `${lang} (write all prose in this language)`;
  }
}

/**
 * Build the stable, cacheable repo summary. Cache hit pays off across N docs
 * generated in the same job (init or update with multiple affected docs).
 *
 * Includes a "Tech stack" section extracted from `package.json` files —
 * this acts as ground truth so the model doesn't guess (e.g. confusing
 * Hono with Express because the file shape looks similar).
 */
export async function buildRepoContext({
  index,
  config,
  absoluteRepoPath,
}: RepoContextInputs): Promise<string> {
  const dirCounts = new Map<string, number>();
  const langCounts = new Map<string, number>();

  for (const file of index.files) {
    const top = file.path.split("/")[0] ?? "";
    if (top) dirCounts.set(top, (dirCounts.get(top) ?? 0) + 1);
    langCounts.set(file.language, (langCounts.get(file.language) ?? 0) + 1);
  }

  const sortedDirs = [...dirCounts.entries()].sort((a, b) => b[1] - a[1]);
  const sortedLangs = [...langCounts.entries()].sort((a, b) => b[1] - a[1]);

  const indexLines = index.files
    .slice(0, MAX_FILE_INDEX_ROWS)
    .map((f) => `- ${f.path} [${f.language}, ${f.size}B]`);
  const indexNote =
    index.files.length > MAX_FILE_INDEX_ROWS
      ? `- … (${index.files.length - MAX_FILE_INDEX_ROWS} more files truncated)`
      : null;

  const techStack = await collectTechStack(absoluteRepoPath);

  return [
    `# Repository context`,
    "",
    `Commit: \`${index.commitSha}\``,
    `Total indexed files: ${index.files.length}`,
    `Documentation language: ${describeLanguage(config.language)}`,
    `Output style: ${config.output.style ?? "detailed"}`,
    "",
    `## Tech stack`,
    "",
    `These are the libraries and tools actually declared in the repo's \`package.json\` files. Treat this list as ground truth; do not guess otherwise.`,
    "",
    ...techStack,
    "",
    `## Top-level directories`,
    ...sortedDirs.map(([dir, n]) => `- \`${dir}/\` (${n} file${n === 1 ? "" : "s"})`),
    "",
    `## Languages`,
    ...sortedLangs.map(([lang, n]) => `- ${lang} (${n})`),
    "",
    `## File index`,
    ...indexLines,
    indexNote ?? "",
  ]
    .filter(Boolean)
    .join("\n");
}

/**
 * Walk every `package.json` reachable from the repo root (skipping nested
 * `node_modules`), collect dependency names, and emit a deduped list grouped
 * by which package.json declared them.
 */
async function collectTechStack(absoluteRepoPath: string): Promise<string[]> {
  const found = await findPackageJsons(absoluteRepoPath);
  if (found.length === 0) return ["_(no package.json files found)_"];

  const lines: string[] = [];
  const allDeps = new Set<string>();

  for (const rel of found.slice(0, 20)) {
    try {
      const abs = path.join(absoluteRepoPath, rel);
      const raw = await fs.readFile(abs, "utf8");
      const pkg = JSON.parse(raw) as {
        name?: string;
        dependencies?: Record<string, string>;
        devDependencies?: Record<string, string>;
      };
      const deps = Object.keys(pkg.dependencies ?? {});
      const devDeps = Object.keys(pkg.devDependencies ?? {});
      if (deps.length === 0 && devDeps.length === 0) continue;

      const label = pkg.name ?? rel;
      lines.push(`### \`${rel}\` (${label})`);
      if (deps.length > 0) {
        lines.push(`- runtime: ${deps.map((d) => `\`${d}\``).join(", ")}`);
        deps.forEach((d) => allDeps.add(d));
      }
      if (devDeps.length > 0) {
        lines.push(`- dev: ${devDeps.map((d) => `\`${d}\``).join(", ")}`);
        devDeps.forEach((d) => allDeps.add(d));
      }
      lines.push("");
    } catch {
      // skip unreadable / non-JSON
    }
  }

  if (lines.length === 0) return ["_(no parseable package.json files found)_"];
  return lines;
}

const PKG_SCAN_SKIP = new Set(["node_modules", ".git", ".next", "dist", "build", ".turbo"]);
const PKG_SCAN_MAX_DEPTH = 4;

async function findPackageJsons(rootPath: string): Promise<string[]> {
  const results: string[] = [];

  async function walk(dir: string, depth: number, relPrefix: string) {
    if (depth > PKG_SCAN_MAX_DEPTH) return;
    let entries;
    try {
      entries = await fs.readdir(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const e of entries) {
      if (PKG_SCAN_SKIP.has(e.name)) continue;
      const full = path.join(dir, e.name);
      const rel = relPrefix ? `${relPrefix}/${e.name}` : e.name;
      if (e.isFile() && e.name === "package.json") {
        results.push(rel);
      } else if (e.isDirectory()) {
        await walk(full, depth + 1, rel);
      }
    }
  }

  await walk(rootPath, 0, "");
  return results.sort();
}

export interface PerDocInputs {
  absoluteRepoPath: string;
  doc: AffectedDoc;
  /** When updating, the current content of the doc (may be undefined for create). */
  currentDoc: string | undefined;
  /** Subset of fileChanges relevant to this doc — used for diff context. */
  fileChanges: FileChange[];
  changeSet: ChangeSet;
}

export async function buildPerDocPrompt(args: PerDocInputs): Promise<string> {
  const { absoluteRepoPath, doc, currentDoc, fileChanges } = args;

  const sourceFiles = await loadSourceFiles(
    absoluteRepoPath,
    doc.triggerFiles.slice(0, MAX_FILES_PER_DOC),
  );

  const skippedFiles = Math.max(0, doc.triggerFiles.length - MAX_FILES_PER_DOC);

  const relevantDiffs = fileChanges.filter((c) => doc.triggerFiles.includes(c.path));

  const sections: string[] = [];

  sections.push(
    `Action: ${doc.action}`,
    `Document path: ${doc.docPath}`,
    `Reason: ${doc.reason}`,
    "",
  );

  if (doc.action === "update" && currentDoc) {
    sections.push(`## Current document content`, "", "```markdown", currentDoc, "```", "");
    sections.push(
      `Preserve sections that are not affected by the changes below. Update only what the changes require. Keep the document's existing structure unless it no longer fits the code.`,
      "",
    );
  } else {
    sections.push(
      `## Goal`,
      "",
      `Write the documentation body for \`${doc.docPath}\`. The reader is a developer who has not seen this part of the codebase before.`,
      "",
    );
  }

  if (relevantDiffs.length > 0) {
    sections.push(`## Recent changes`, "");
    for (const change of relevantDiffs) {
      sections.push(`### \`${change.path}\` (${change.changeKind})`);
      const trimmedDiff = truncate(change.diff, 6000);
      sections.push("```diff", trimmedDiff, "```", "");
    }
  }

  sections.push(`## Source files for this document`, "");
  for (const file of sourceFiles) {
    sections.push(`### \`${file.path}\``);
    sections.push("```" + file.language, file.body, "```", "");
  }
  if (skippedFiles > 0) {
    sections.push(`_(${skippedFiles} additional source file(s) omitted for brevity)_`, "");
  }

  sections.push(
    `## Output`,
    "",
    `Generate the Markdown body for \`${doc.docPath}\` now.`,
    `- No YAML frontmatter.`,
    `- No top-level title — start with the first paragraph or H2.`,
    `- ${doc.action === "create" ? "Create from scratch." : "Edit the existing document; output the full new body."}`,
  );

  return sections.join("\n");
}

interface LoadedFile {
  path: string;
  language: string;
  body: string;
}

async function loadSourceFiles(
  absoluteRepoPath: string,
  paths: string[],
): Promise<LoadedFile[]> {
  const out: LoadedFile[] = [];
  for (const rel of paths) {
    const abs = path.join(absoluteRepoPath, rel);
    try {
      const raw = await fs.readFile(abs, "utf8");
      out.push({
        path: rel,
        language: extToLang(path.extname(rel)),
        body: truncateLines(raw, MAX_LINES_PER_FILE),
      });
    } catch {
      // skip unreadable files silently
    }
  }
  return out;
}

function truncateLines(text: string, maxLines: number): string {
  const lines = text.split("\n");
  if (lines.length <= maxLines) return text;
  return [
    ...lines.slice(0, maxLines),
    `// … (${lines.length - maxLines} more lines truncated)`,
  ].join("\n");
}

function truncate(text: string, maxChars: number): string {
  if (text.length <= maxChars) return text;
  return text.slice(0, maxChars) + `\n… (${text.length - maxChars} more chars truncated)`;
}

function extToLang(ext: string): string {
  const map: Record<string, string> = {
    ".ts": "ts",
    ".tsx": "tsx",
    ".js": "js",
    ".jsx": "jsx",
    ".mjs": "js",
    ".cjs": "js",
    ".py": "python",
    ".rb": "ruby",
    ".go": "go",
    ".rs": "rust",
    ".java": "java",
    ".kt": "kotlin",
    ".sh": "bash",
    ".sql": "sql",
    ".json": "json",
    ".yaml": "yaml",
    ".yml": "yaml",
    ".md": "markdown",
  };
  return map[ext.toLowerCase()] ?? "";
}
