"use client";

import Link from "next/link";
import type { Route } from "next";
import { usePathname } from "next/navigation";
import { Activity, FolderGit2, Gauge, Settings, UserRound } from "lucide-react";

import { LogoMark } from "@/components/brand/logo";
import { cn } from "@/lib/utils";

interface NavItem {
  href: Route;
  label: string;
  icon: typeof FolderGit2;
}

const NAV: NavItem[] = [
  { href: "/repos", label: "Repos", icon: FolderGit2 },
  { href: "/activity", label: "Activity", icon: Activity },
  { href: "/usage", label: "Usage", icon: Gauge },
  { href: "/settings", label: "Settings", icon: Settings },
];

export function AppSidebar({ workspace }: { workspace: { name: string; tier: string } }) {
  const pathname = usePathname();

  return (
    <aside className="fixed left-0 top-0 z-40 flex h-screen w-[240px] flex-col border-r border-[var(--color-border)] bg-[var(--color-surface)] py-4">
      {/* Workspace */}
      <div className="mb-6 flex items-center gap-3 px-4">
        <div className="flex size-8 items-center justify-center rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface-elevated)]">
          <LogoMark size={16} className="text-[var(--color-foreground)]" />
        </div>
        <div className="min-w-0">
          <div className="truncate text-sm font-semibold text-[var(--color-foreground)]">
            {workspace.name}
          </div>
          <div className="truncate text-[11px] uppercase tracking-wider text-[var(--color-muted)]">
            {workspace.tier}
          </div>
        </div>
      </div>

      {/* Nav */}
      <nav className="flex-1 space-y-0.5 px-2">
        {NAV.map((item) => {
          const isActive =
            item.href === "/repos"
              ? pathname === "/repos" || pathname.startsWith("/repos/")
              : pathname === item.href || pathname.startsWith(`${item.href}/`);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "relative flex items-center gap-3 rounded-[var(--radius-sm)] px-3 py-2 text-sm transition-colors",
                isActive
                  ? "bg-[var(--color-surface-elevated)] text-[var(--color-foreground)]"
                  : "text-[var(--color-muted)] hover:bg-[var(--color-surface-elevated)]/60 hover:text-[var(--color-foreground)]",
              )}
            >
              {isActive && (
                <span className="absolute inset-y-1 left-0 w-0.5 rounded-r bg-[var(--color-accent)]" />
              )}
              <Icon className="size-4" />
              {item.label}
            </Link>
          );
        })}
      </nav>

      {/* Profile */}
      <div className="mt-auto border-t border-[var(--color-border)] px-2 pt-3">
        <button
          type="button"
          className="flex w-full items-center gap-3 rounded-[var(--radius-sm)] px-3 py-2 text-sm text-[var(--color-muted)] transition-colors hover:bg-[var(--color-surface-elevated)]/60 hover:text-[var(--color-foreground)]"
        >
          <UserRound className="size-4" />
          Profile
        </button>
      </div>
    </aside>
  );
}
