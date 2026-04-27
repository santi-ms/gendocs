"use client";

import Link from "next/link";
import type { Route } from "next";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Activity, FolderGit2, Gauge, LogOut, X } from "lucide-react";

import { LogoMark } from "@/components/brand/logo";
import { cn } from "@/lib/utils";

interface NavItem {
  href: Route;
  label: string;
  icon: typeof FolderGit2;
}

// Settings is intentionally absent until it persists to the DB. The page
// itself still exists for direct URLs but is gated by a "coming soon"
// banner.
const NAV: NavItem[] = [
  { href: "/repos", label: "Repos", icon: FolderGit2 },
  { href: "/activity", label: "Activity", icon: Activity },
  { href: "/usage", label: "Usage", icon: Gauge },
];

interface SidebarUser {
  login: string;
  avatarUrl: string | null;
}

/**
 * Sidebar. On >=md, fixed at left:0 with no backdrop. On <md, slides in
 * from the left as a drawer when `mobileOpen` is true; tapping the
 * backdrop closes it via `onClose`.
 */
export function AppSidebar({
  user,
  mobileOpen,
  onClose,
}: {
  user: SidebarUser;
  mobileOpen: boolean;
  onClose: () => void;
}) {
  const pathname = usePathname();
  const [profileOpen, setProfileOpen] = useState(false);

  return (
    <>
      {/* Mobile backdrop. Hidden on >=md and when drawer is closed. */}
      <button
        type="button"
        aria-hidden={!mobileOpen}
        tabIndex={mobileOpen ? 0 : -1}
        onClick={onClose}
        className={cn(
          "fixed inset-0 z-40 bg-black/50 transition-opacity md:hidden",
          mobileOpen ? "opacity-100" : "pointer-events-none opacity-0",
        )}
      />

      <aside
        className={cn(
          "fixed left-0 top-0 z-50 flex h-screen w-[260px] flex-col border-r border-[var(--color-border)] bg-[var(--color-surface)] py-4 transition-transform duration-200 ease-out",
          "md:w-[240px] md:translate-x-0",
          mobileOpen ? "translate-x-0" : "-translate-x-full",
        )}
      >
        {/* Brand + close (close visible only on mobile) */}
        <div className="mb-6 flex items-center gap-3 px-4">
          <div className="flex size-8 items-center justify-center rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface-elevated)]">
            <LogoMark size={16} className="text-[var(--color-foreground)]" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm font-semibold text-[var(--color-foreground)]">
              Gendocs
            </div>
            <div className="truncate text-[11px] uppercase tracking-wider text-[var(--color-muted)]">
              Beta
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close menu"
            className="-mr-1 flex size-8 items-center justify-center rounded-[var(--radius-sm)] text-[var(--color-muted)] transition-colors hover:bg-[var(--color-surface-elevated)] hover:text-[var(--color-foreground)] md:hidden"
          >
            <X className="size-4" />
          </button>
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

        {/* Profile + sign out */}
        <div className="mt-auto border-t border-[var(--color-border)] px-2 pt-3">
          <button
            type="button"
            onClick={() => setProfileOpen((v) => !v)}
            aria-expanded={profileOpen}
            className="flex w-full items-center gap-3 rounded-[var(--radius-sm)] px-3 py-2 text-left text-sm text-[var(--color-foreground)] transition-colors hover:bg-[var(--color-surface-elevated)]/60"
          >
            <Avatar user={user} />
            <span className="min-w-0 flex-1 truncate font-mono text-xs text-[var(--color-muted)]">
              {user.login}
            </span>
          </button>
          {profileOpen && (
            <form action="/api/auth/logout" method="post" className="mt-1">
              <button
                type="submit"
                className="flex w-full items-center gap-3 rounded-[var(--radius-sm)] px-3 py-2 text-sm text-[var(--color-muted)] transition-colors hover:bg-[var(--color-surface-elevated)]/60 hover:text-[var(--color-foreground)]"
              >
                <LogOut className="size-4" />
                Sign out
              </button>
            </form>
          )}
        </div>
      </aside>
    </>
  );
}

function Avatar({ user }: { user: SidebarUser }) {
  if (user.avatarUrl) {
    // eslint-disable-next-line @next/next/no-img-element -- GitHub avatar URL, no need to optimize
    return (
      <img
        src={user.avatarUrl}
        alt=""
        width={24}
        height={24}
        className="size-6 shrink-0 rounded-full border border-[var(--color-border)] object-cover"
      />
    );
  }
  return (
    <span className="flex size-6 shrink-0 items-center justify-center rounded-full border border-[var(--color-border)] bg-[var(--color-surface-elevated)] text-[10px] font-semibold uppercase text-[var(--color-foreground)]">
      {user.login.slice(0, 1)}
    </span>
  );
}
