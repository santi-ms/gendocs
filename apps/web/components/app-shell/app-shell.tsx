"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { usePathname } from "next/navigation";

import { AppSidebar } from "./app-sidebar";

interface SidebarToggle {
  open: boolean;
  setOpen: (v: boolean) => void;
}

const Ctx = createContext<SidebarToggle | null>(null);

/**
 * Hook used by the topbar's hamburger button to open the mobile drawer.
 * Returns a no-op when called outside an AppShell so the topbar can also
 * be rendered on standalone pages like /onboarding without crashing.
 */
export function useSidebarToggle(): SidebarToggle {
  return useContext(Ctx) ?? { open: false, setOpen: () => undefined };
}

import type { PlanTier } from "@/lib/db/schema";

interface AppShellUser {
  login: string;
  avatarUrl: string | null;
  plan: PlanTier;
  isAdmin: boolean;
  capacityPct: number;
}

/**
 * Dashboard chrome: fixed sidebar on >=md, slide-in drawer + backdrop on
 * mobile. Auto-closes the drawer on route change so navigating from the
 * mobile menu doesn't leave it covering the content.
 */
export function AppShell({
  user,
  children,
}: {
  user: AppShellUser;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  return (
    <Ctx.Provider value={{ open, setOpen }}>
      <div className="flex min-h-screen bg-[var(--color-background)]">
        <AppSidebar
          user={user}
          mobileOpen={open}
          onClose={() => setOpen(false)}
        />
        <div className="flex w-full flex-1 flex-col md:ml-[240px]">{children}</div>
      </div>
    </Ctx.Provider>
  );
}
