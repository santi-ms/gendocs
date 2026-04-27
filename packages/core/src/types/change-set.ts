/**
 * The delta between two commits + the docs that should be touched as a result.
 * Source of truth: spec/phase-0.md §5.3.
 */

export type FileChangeKind = "added" | "modified" | "deleted" | "renamed";
export type Significance = "cosmetic" | "minor" | "significant";
export type DocAction = "update" | "create" | "delete" | "review";

export interface FileChange {
  path: string;
  changeKind: FileChangeKind;
  oldPath?: string;
  diff: string;
  significance?: Significance;
}

export interface AffectedDoc {
  docPath: string;
  triggerFiles: string[];
  action: DocAction;
  reason: string;
  /**
   * Optional explicit source globs for this doc — used by the planner when it
   * already knows the area the doc covers (typical for `init`). Falls through
   * to existing frontmatter (on update) or LCP-derived globs from
   * `triggerFiles` (last resort) when not set.
   */
  sourceGlobs?: string[];
}

export interface ChangeSet {
  fromSha: string;
  toSha: string;
  fileChanges: FileChange[];
  affectedDocs: AffectedDoc[];
}
