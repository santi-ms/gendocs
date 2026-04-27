import { cn } from "@/lib/utils";

type Segment = "ok" | "active" | "failed" | "pending";

export function JobMiniStepper({
  segments,
  className,
}: {
  segments: Segment[];
  className?: string;
}) {
  return (
    <div className={cn("flex items-center gap-1", className)}>
      {segments.map((s, i) => (
        <div
          key={i}
          className={cn(
            "h-1 flex-1 rounded-full transition-colors",
            s === "ok" && "bg-[var(--color-accent)]",
            s === "active" && "bg-[var(--color-info)] animate-pulse",
            s === "failed" && "bg-[var(--color-danger)]",
            s === "pending" && "bg-[var(--color-border)]",
          )}
        />
      ))}
    </div>
  );
}
