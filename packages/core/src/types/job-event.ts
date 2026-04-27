/**
 * Lifecycle events emitted by a job. Each step emits one or more events.
 * Source of truth: spec/phase-0.md §6.
 */

export type JobStep =
  | "queued"
  | "cloning"
  | "indexing"
  | "mapping"
  | "diffing"
  | "planning"
  | "generating"
  | "writing"
  | "done"
  | "failed";

export type JobStatus = "started" | "progress" | "completed" | "failed";

export interface JobError {
  code: string;
  message: string;
  stack?: string;
}

export interface JobEvent {
  jobId: string;
  step: JobStep;
  status: JobStatus;
  timestamp: string;
  message?: string;
  data?: unknown;
  error?: JobError;
}

export const JOB_STEPS_IN_ORDER: readonly JobStep[] = [
  "queued",
  "cloning",
  "indexing",
  "mapping",
  "diffing",
  "planning",
  "generating",
  "writing",
  "done",
] as const;
