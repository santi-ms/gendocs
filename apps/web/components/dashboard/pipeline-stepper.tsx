import { Check, X } from "lucide-react";

import { cn } from "@/lib/utils";
import type { JobStepInfo } from "@/lib/mock-data";

export function PipelineStepper({ steps }: { steps: JobStepInfo[] }) {
  return (
    <ul className="relative flex flex-col before:absolute before:bottom-2 before:left-[11px] before:top-2 before:w-px before:bg-[var(--color-border)]">
      {steps.map((s, i) => {
        if (s.status === "active") return <ActiveStep key={i} step={s} />;
        return <StaticStep key={i} step={s} />;
      })}
    </ul>
  );
}

function StaticStep({ step }: { step: JobStepInfo }) {
  return (
    <li className="group relative flex items-center gap-3 py-2 pl-10">
      <Indicator status={step.status} />
      <span
        className={cn(
          "text-sm transition-colors",
          step.status === "completed" && "text-[var(--color-muted)]",
          step.status === "failed" && "text-[var(--color-danger)]",
          step.status === "pending" && "text-[var(--color-muted-strong)]",
        )}
      >
        {step.label}
      </span>
      {step.durationLabel && (
        <span className="ml-auto pr-2 font-mono text-[10px] text-[var(--color-muted-strong)]">
          {step.durationLabel}
        </span>
      )}
    </li>
  );
}

function ActiveStep({ step }: { step: JobStepInfo }) {
  return (
    <li className="relative my-1 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface-elevated)] py-2 pl-10 pr-3">
      <span className="absolute inset-y-0 left-0 w-0.5 rounded-l bg-[var(--color-accent)]" />
      <div className="flex flex-col gap-1.5">
        <span className="text-sm font-medium text-[var(--color-accent)]">{step.label}</span>
        <div className="flex items-center gap-2">
          <div className="h-1 flex-1 overflow-hidden rounded-full bg-[var(--color-border)]">
            <div
              className="h-full rounded-full bg-[var(--color-accent)] transition-all"
              style={{ width: `${Math.round((step.progress ?? 0) * 100)}%` }}
            />
          </div>
          <span className="font-mono text-[10px] text-[var(--color-accent)]">
            {Math.round((step.progress ?? 0) * 100)}%
          </span>
        </div>
      </div>
    </li>
  );
}

function Indicator({ status }: { status: JobStepInfo["status"] }) {
  if (status === "completed") {
    return (
      <span className="absolute left-1.5 z-10 flex size-5 items-center justify-center rounded-full bg-[var(--color-surface-elevated)] ring-4 ring-[var(--color-background)]">
        <Check className="size-3 text-[var(--color-muted)]" />
      </span>
    );
  }
  if (status === "failed") {
    return (
      <span className="bg-[var(--color-danger)]/15 absolute left-1.5 z-10 flex size-5 items-center justify-center rounded-full ring-4 ring-[var(--color-background)]">
        <X className="size-3 text-[var(--color-danger)]" />
      </span>
    );
  }
  return (
    <span className="absolute left-2 z-10 size-3 rounded-full border border-[var(--color-border)] bg-[var(--color-background)] ring-4 ring-[var(--color-background)]" />
  );
}
