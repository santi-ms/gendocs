import { Check } from "lucide-react";

import { cn } from "@/lib/utils";

export interface Step {
  id: string;
  label: string;
}

interface StepperProps {
  steps: readonly Step[];
  currentIndex: number;
}

export function Stepper({ steps, currentIndex }: StepperProps) {
  return (
    <div className="flex items-center">
      {steps.map((step, i) => {
        const isCompleted = i < currentIndex;
        const isCurrent = i === currentIndex;
        const isLast = i === steps.length - 1;

        return (
          <div key={step.id} className="flex flex-1 items-center">
            <div className="flex shrink-0 items-center gap-2">
              <div
                className={cn(
                  "flex size-6 items-center justify-center rounded-full text-[11px] font-medium transition-colors",
                  isCompleted &&
                    "bg-[var(--color-accent)] text-[var(--color-accent-foreground)]",
                  isCurrent && "bg-[var(--color-accent)] text-[var(--color-accent-foreground)]",
                  !isCompleted &&
                    !isCurrent &&
                    "border border-[var(--color-border)] bg-[var(--color-surface-elevated)] text-[var(--color-muted)]",
                )}
              >
                {isCompleted ? <Check className="size-3.5" /> : i + 1}
              </div>
              <span
                className={cn(
                  "text-[11px] font-medium uppercase tracking-wider transition-colors",
                  (isCompleted || isCurrent)
                    ? "text-[var(--color-foreground)]"
                    : "text-[var(--color-muted)]",
                )}
              >
                {step.label}
              </span>
            </div>
            {!isLast && (
              <div
                className={cn(
                  "mx-4 h-px flex-1 transition-colors",
                  isCompleted ? "bg-[var(--color-accent)]" : "bg-[var(--color-border)]",
                )}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}
