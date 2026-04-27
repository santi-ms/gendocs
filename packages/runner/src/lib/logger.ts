import pc from "picocolors";

import type { JobEvent, JobStep, JobStatus } from "@gendocs/core";

export type LogMode = "human" | "json";

export interface Logger {
  emit(event: Omit<JobEvent, "timestamp" | "jobId"> & { jobId?: string }): void;
  start(step: JobStep, message?: string, data?: unknown): void;
  progress(step: JobStep, message: string, data?: unknown): void;
  done(step: JobStep, message?: string, data?: unknown): void;
  fail(step: JobStep, message: string, error?: unknown): void;
  /** Read collected events (for persistence). */
  events(): JobEvent[];
}

export function createLogger(jobId: string, mode: LogMode = "human"): Logger {
  const collected: JobEvent[] = [];

  function emit(partial: Omit<JobEvent, "timestamp" | "jobId"> & { jobId?: string }) {
    const ev: JobEvent = {
      jobId,
      timestamp: new Date().toISOString(),
      ...partial,
    } as JobEvent;
    collected.push(ev);
    if (mode === "json") {
      process.stdout.write(JSON.stringify(ev) + "\n");
    } else {
      process.stdout.write(formatHuman(ev) + "\n");
    }
  }

  return {
    emit,
    start(step, message, data) {
      emit({ step, status: "started", message, data });
    },
    progress(step, message, data) {
      emit({ step, status: "progress", message, data });
    },
    done(step, message, data) {
      emit({ step, status: "completed", message, data });
    },
    fail(step, message, error) {
      const err =
        error instanceof Error
          ? { code: error.name, message: error.message, stack: error.stack }
          : { code: "Error", message: String(error ?? "unknown") };
      emit({ step, status: "failed", message, error: err });
    },
    events() {
      return collected;
    },
  };
}

function formatHuman(ev: JobEvent): string {
  const time = ev.timestamp.slice(11, 19);
  const status = ev.status;
  const tag = statusTag(status);
  const stepLabel = pc.dim(ev.step.padEnd(10, " "));
  const msg = ev.message ?? "";
  const errLine = ev.error ? `\n   ${pc.red(`${ev.error.code}: ${ev.error.message}`)}` : "";
  return `${pc.dim(time)} ${tag} ${stepLabel} ${msg}${errLine}`;
}

function statusTag(status: JobStatus): string {
  switch (status) {
    case "started":
      return pc.dim("·");
    case "progress":
      return pc.cyan("›");
    case "completed":
      return pc.green("✓");
    case "failed":
      return pc.red("✗");
  }
}
