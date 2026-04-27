import type { GendocsConfig } from "./config";

/**
 * Snapshot of a repository at a given commit. Persisted to `.gendocs/index.json`.
 * Source of truth: spec/phase-0.md §5.1.
 */

export type SymbolKind = "function" | "class" | "type" | "interface" | "const" | "enum";

export interface IndexedFile {
  path: string;
  language: string;
  hash: string;
  size: number;
  exports?: string[];
}

export interface CodeSymbol {
  name: string;
  kind: SymbolKind;
  file: string;
  line: number;
  exported: boolean;
}

export interface RepoIndex {
  repoId: string;
  commitSha: string;
  generatedAt: string;
  config: GendocsConfig;
  files: IndexedFile[];
  symbols: CodeSymbol[];
}
