import Link from "next/link";
import type { Route } from "next";
import { ChevronRight } from "lucide-react";

import { cn } from "@/lib/utils";

export interface Crumb {
  label: string;
  href?: Route;
  mono?: boolean;
}

export function AppTopbar({ crumbs }: { crumbs: Crumb[] }) {
  return (
    <header className="fixed left-[240px] top-0 z-30 flex h-12 w-[calc(100%-240px)] items-center justify-between border-b border-[var(--color-border)] bg-[var(--color-background)]/85 px-6 backdrop-blur-md">
      <nav className="flex items-center gap-2 text-xs">
        {crumbs.map((c, i) => {
          const last = i === crumbs.length - 1;
          const className = cn(
            last
              ? "text-[var(--color-foreground)] font-medium"
              : "text-[var(--color-muted)] hover:text-[var(--color-foreground)] transition-colors",
            c.mono && "font-mono",
          );
          return (
            <span key={i} className="flex items-center gap-2">
              {i > 0 && <ChevronRight className="size-3 text-[var(--color-muted-strong)]" />}
              {c.href && !last ? (
                <Link href={c.href} className={className}>
                  {c.label}
                </Link>
              ) : (
                <span className={className}>{c.label}</span>
              )}
            </span>
          );
        })}
      </nav>
      <div className="flex items-center gap-3 text-xs text-[var(--color-muted)]">
        <span className="rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-1 font-mono text-[10px]">
          beta
        </span>
      </div>
    </header>
  );
}
