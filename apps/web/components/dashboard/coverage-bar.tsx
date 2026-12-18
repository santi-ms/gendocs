import { cn } from "@/lib/utils";

export function CoverageBar({
  value,
  known,
  tone = "ok",
  className,
}: {
  value: number; // 0..1
  known: boolean;
  tone?: "ok" | "warn" | "danger" | "muted";
  className?: string;
}) {
  const pct = Math.max(0, Math.min(1, value));
  const fillClass =
    tone === "danger"
      ? "bg-[var(--color-danger)]"
      : tone === "warn"
        ? "bg-[var(--color-warning)]"
        : tone === "muted"
          ? "bg-[var(--color-muted-strong)]"
          : "bg-[var(--color-accent)]";

  return (
    <div className={cn("flex items-center gap-3", className)}>
      <div className="h-1 w-24 overflow-hidden rounded-full bg-[var(--color-border)]">
        <div
          className={cn("h-full transition-all", fillClass)}
          style={{ width: `${pct * 100}%` }}
        />
      </div>
      <span className="font-mono text-[11px] text-[var(--color-muted)]">
        {known ? `${Math.round(pct * 100)}%` : "—"}
      </span>
    </div>
  );
}
