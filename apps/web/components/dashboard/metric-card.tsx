import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";

import { cn } from "@/lib/utils";

interface MetricCardProps {
  label: string;
  value: string;
  deltaPct: number;
}

export function MetricCard({ label, value, deltaPct }: MetricCardProps) {
  const direction = deltaPct === 0 ? "flat" : deltaPct > 0 ? "up" : "down";
  const Icon = direction === "up" ? ArrowUpRight : direction === "down" ? ArrowDownRight : Minus;

  return (
    <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
      <div className="text-[11px] font-medium uppercase tracking-wider text-[var(--color-muted)]">
        {label}
      </div>
      <div className="mt-3 flex items-baseline gap-2">
        <div className="font-mono text-2xl font-semibold tracking-tight text-[var(--color-foreground)]">
          {value}
        </div>
        <div
          className={cn(
            "inline-flex items-center gap-0.5 text-xs",
            direction === "up" && "text-[var(--color-accent)]",
            direction === "down" && "text-[var(--color-danger)]",
            direction === "flat" && "text-[var(--color-muted)]",
          )}
        >
          <Icon className="size-3" />
          {direction === "flat" ? "0%" : `${Math.abs(deltaPct)}%`}
        </div>
      </div>
    </div>
  );
}
