"use client";

import { useState } from "react";
import { ChevronRight } from "lucide-react";

import { cn } from "@/lib/utils";

export function RawEvents({ events, traceId }: { events: string[]; traceId?: string }) {
  const [open, setOpen] = useState(true);

  return (
    <section className="overflow-hidden rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)]">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center justify-between bg-[var(--color-surface-elevated)] px-4 py-2.5 text-left transition-colors hover:bg-[var(--color-surface-elevated)]/80"
      >
        <span className="flex items-center gap-2">
          <ChevronRight
            className={cn(
              "size-4 text-[var(--color-muted)] transition-transform",
              open && "rotate-90",
            )}
          />
          <span className="text-sm font-medium text-[var(--color-foreground)]">
            Raw events (JSONL)
          </span>
        </span>
        {traceId && (
          <span className="font-mono text-[10px] text-[var(--color-muted)]">
            Trace: {traceId}
          </span>
        )}
      </button>
      {open && (
        <pre className="overflow-x-auto border-t border-[var(--color-border)] bg-[var(--color-background)] p-4 font-mono text-[11px] leading-relaxed text-[var(--color-muted)]">
          {events.map((line, i) => (
            <div key={i}>{line}</div>
          ))}
        </pre>
      )}
    </section>
  );
}
