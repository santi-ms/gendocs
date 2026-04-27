/**
 * Final output of a job. Persisted to `.gendocs/last-patch.json` and, in
 * later phases, translated into a GitHub Pull Request.
 * Source of truth: spec/phase-0.md §5.4.
 */

export type DocChangeKind = "create" | "update" | "delete";

export interface DocPatchMetadata {
  tokensUsed: number;
  durationMs: number;
  model: string;
  cost?: number;
}

export interface DocChange {
  docPath: string;
  kind: DocChangeKind;
  before?: string;
  after?: string;
  rationale: string;
}

export interface DocPatch {
  jobId: string;
  fromSha: string;
  toSha: string;
  summary: string;
  changes: DocChange[];
  metadata: DocPatchMetadata;
}
