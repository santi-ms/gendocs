import type { DocPatch, JobEvent } from "@gendocs/core";

export interface RunResult {
  patch: DocPatch;
  events: JobEvent[];
}
