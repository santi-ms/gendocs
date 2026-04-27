import { cn } from "@/lib/utils";

/**
 * Coarse-grained UI status. Real DB job statuses (queued/running/succeeded/
 * failed/skipped) collapse into one of these for the dashboard:
 *   running          → generating
 *   succeeded/skipped→ active
 *   failed           → error
 *   no jobs yet      → pending
 *   repo disconnected→ paused
 */
export type RepoUiStatus = "active" | "generating" | "error" | "pending" | "paused";

const STATUS_COPY: Record<
  RepoUiStatus,
  { label: string; dotClass: string; textClass?: string }
> = {
  active: {
    label: "Active",
    dotClass: "bg-[var(--color-accent)] shadow-[0_0_8px_rgba(34,197,94,0.45)]",
  },
  generating: {
    label: "Generating",
    dotClass: "bg-[var(--color-info)] animate-pulse",
  },
  error: {
    label: "Sync error",
    dotClass: "bg-[var(--color-danger)]",
    textClass: "text-[var(--color-danger)]",
  },
  pending: {
    label: "Pending",
    dotClass: "bg-[var(--color-muted-strong)]",
  },
  paused: {
    label: "Paused",
    dotClass: "bg-[var(--color-muted-strong)]",
  },
};

export function StatusBadge({
  status,
  className,
}: {
  status: RepoUiStatus;
  className?: string;
}) {
  const copy = STATUS_COPY[status];
  return (
    <span className={cn("inline-flex items-center gap-2 text-xs", className)}>
      <span className={cn("size-1.5 shrink-0 rounded-full", copy.dotClass)} />
      <span className={cn("text-[var(--color-muted)]", copy.textClass)}>{copy.label}</span>
    </span>
  );
}
