/**
 * Schema for `gendocs.config.json` placed at the root of a target repository.
 * Source of truth: spec/phase-0.md §7.
 */

export type DocStyle = "concise" | "detailed";
/**
 * `auto` = detect from the repo's README on first run; the SaaS layer
 * resolves it to a concrete value before invoking the runner. Concrete
 * values are persisted on the repo row so subsequent runs skip detection.
 */
export type DocLanguage = "auto" | "en" | "es" | "pt";
/**
 * Documentation depth profile, billed against the user's monthly capacity.
 *  - minimal: a single polished overview page. Cheapest.
 *  - basic: overview + one top-level summary. Mid.
 *  - standard: overview + one page per top-level module (current default).
 *  - detailed: standard + architecture/decision pages (gated to paid plans).
 *
 * Resolved to a concrete value by the SaaS layer (from the `repos.doc_profile`
 * column) and forwarded to the runner. CLI consumers default to `standard`.
 */
export type DocProfile = "minimal" | "basic" | "standard" | "detailed";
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
