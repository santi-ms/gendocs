import type { LucideIcon } from "lucide-react";

import { AppTopbar } from "@/components/app-shell/app-topbar";
import type { Crumb } from "@/components/app-shell/app-topbar";

interface PlaceholderProps {
  title: string;
  description: string;
  icon: LucideIcon;
  crumbs: Crumb[];
}

export function Placeholder({ title, description, icon: Icon, crumbs }: PlaceholderProps) {
  return (
    <>
      <AppTopbar crumbs={crumbs} />
      <main className="flex flex-1 items-center justify-center px-4 pt-12 sm:px-6 md:px-8">
        <div className="flex max-w-md flex-col items-center text-center">
          <div className="mb-5 flex size-12 items-center justify-center rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)]">
            <Icon className="size-5 text-[var(--color-muted)]" />
          </div>
          <h1 className="text-xl font-semibold tracking-tight text-[var(--color-foreground)]">
            {title}
          </h1>
          <p className="mt-2 text-sm text-[var(--color-muted)]">{description}</p>
          <span className="mt-5 inline-flex rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider text-[var(--color-muted)]">
            Coming soon
          </span>
        </div>
      </main>
    </>
  );
}
