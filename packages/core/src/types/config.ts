/**
 * Schema for `gendocs.config.json` placed at the root of a target repository.
 * Source of truth: spec/phase-0.md §7.
 */

export type DocStyle = "concise" | "detailed";
export type DocLanguage = "en" | "es";
export type PrStrategy = "rolling" | "per-merge";
export type ModelProvider = "anthropic";

export interface GendocsConfig {
  version: 1;
  output: {
    dir: string;
    style?: DocStyle;
  };
  include: string[];
  exclude: string[];
  language: DocLanguage;
  pr: {
    strategy: PrStrategy;
    branchName?: string;
    targetBranch?: string;
  };
  model?: {
    provider: ModelProvider;
    name: string;
  };
}

export const DEFAULT_CONFIG: GendocsConfig = {
  version: 1,
  output: {
    dir: "docs",
    style: "detailed",
  },
  include: ["src/**", "app/**", "lib/**"],
  exclude: ["**/node_modules/**", "**/.next/**", "**/dist/**"],
  language: "en",
  pr: {
    strategy: "rolling",
    branchName: "gendocs/auto-update",
    targetBranch: "main",
  },
  model: {
    provider: "anthropic",
    name: "claude-sonnet-4-6",
  },
};
