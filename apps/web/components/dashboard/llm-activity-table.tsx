import { Cpu } from "lucide-react";

import { cn } from "@/lib/utils";
import type { LlmCall, LlmCallStatus } from "@/lib/mock-data";

const STATUS_DOT: Record<LlmCallStatus, string> = {
  done: "bg-[var(--color-accent)]",
  running: "bg-[var(--color-info)] animate-pulse",
  queued: "border border-[var(--color-border-strong)] bg-transparent",
  failed: "bg-[var(--color-danger)]",
};

export function LlmActivityTable({ calls }: { calls: LlmCall[] }) {
  return (
    <section className="overflow-hidden rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)]">
      <header className="flex items-center justify-between border-b border-[var(--color-border)] bg-[var(--color-surface-elevated)] px-4 py-2.5">
        <h2 className="flex items-center gap-2 text-sm font-medium text-[var(--color-foreground)]">
          <Cpu className="size-4 text-[var(--color-accent)]" />
          LLM generation activity
        </h2>
        <span className="rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-background)] px-2 py-0.5 font-mono text-[10px] text-[var(--color-muted)]">
          Concurrency: 4
        </span>
      </header>
      <div className="overflow-x-auto">
        <table className="w-full text-left">
          <thead>
            <tr className="bg-[var(--color-background)]/30 border-b border-[var(--color-border)] text-[11px] uppercase tracking-wider text-[var(--color-muted)]">
              <th className="px-4 py-2.5 font-medium">Doc path</th>
              <th className="px-4 py-2.5 font-medium">Model</th>
              <th className="px-4 py-2.5 text-right font-medium">Tokens (in/out)</th>
              <th className="px-4 py-2.5 text-right font-medium">Latency</th>
              <th className="px-4 py-2.5 text-center font-medium">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--color-border)] font-mono text-xs text-[var(--color-muted)]">
            {calls.map((c) => (
              <tr
                key={c.docPath}
                className="hover:bg-[var(--color-surface-elevated)]/50 transition-colors"
              >
                <td className="px-4 py-3 text-[var(--color-foreground)]">{c.docPath}</td>
                <td className="px-4 py-3">{c.model}</td>
                <td className="px-4 py-3 text-right">
                  {c.tokensIn} / {c.tokensOut}
                </td>
                <td
                  className={cn(
                    "px-4 py-3 text-right",
                    c.status === "running" && "text-[var(--color-info)]",
                    c.status === "queued" && "text-[var(--color-muted-strong)]",
                  )}
                >
                  {c.latencyLabel}
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center justify-center">
                    <span className={cn("size-2 rounded-full", STATUS_DOT[c.status])} />
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
