"use client";

import Link from "next/link";
import type { Route } from "next";
import { ChevronRight, Menu } from "lucide-react";

import { useSidebarToggle } from "@/components/app-shell/app-shell";
import { cn } from "@/lib/utils";

export interface Crumb {
  label: string;
  href?: Route;
  mono?: boolean;
}

export function AppTopbar({ crumbs }: { crumbs: Crumb[] }) {
  const { setOpen } = useSidebarToggle();

  return (
    <header className="fixed left-0 top-0 z-30 flex h-12 w-full items-center justify-between gap-3 border-b border-[var(--color-border)] bg-[var(--color-background)]/85 px-4 backdrop-blur-md md:left-[240px] md:w-[calc(100%-240px)] md:px-6">
      <div className="flex min-w-0 items-center gap-2">
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Open menu"
          className="-ml-1 flex size-8 shrink-0 items-center justify-center rounded-[var(--radius-sm)] text-[var(--color-muted)] transition-colors hover:bg-[var(--color-surface-elevated)] hover:text-[var(--color-foreground)] md:hidden"
        >
          <Menu className="size-4" />
        </button>
        <nav className="flex min-w-0 items-center gap-2 text-xs">
          {crumbs.map((c, i) => {
            const last = i === crumbs.length - 1;
            const className = cn(
              last
                ? "text-[var(--color-foreground)] font-medium"
                : "text-[var(--color-muted)] hover:text-[var(--color-foreground)] transition-colors",
              c.mono && "font-mono",
              last && "truncate",
            );
            return (
              <span key={i} className="flex min-w-0 items-center gap-2">
                {i > 0 && (
                  <ChevronRight className="size-3 shrink-0 text-[var(--color-muted-strong)]" />
                )}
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
      </div>
      <div className="flex shrink-0 items-center gap-3 text-xs text-[var(--color-muted)]">
        <span className="rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-1 font-mono text-[10px]">
          beta
        </span>
      </div>
    </header>
  );
}
