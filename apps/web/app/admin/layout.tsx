import Link from "next/link";
import type { Route } from "next";

import { LogoLockup } from "@/components/brand/logo";
import { requireAdminUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Auth + admin gate. Non-admins see Next's 404 page.
  await requireAdminUser();

  return (
    <div className="flex min-h-screen flex-col">
      <header className="flex items-center justify-between border-b border-[var(--color-border)] px-6 py-4">
        <Link href={"/admin" as Route}>
          <LogoLockup />
        </Link>
        <nav className="flex items-center gap-5 text-sm">
          <AdminLink href={"/admin" as Route}>Overview</AdminLink>
          <AdminLink href={"/admin/health" as Route}>Health</AdminLink>
          <AdminLink href={"/admin/codes" as Route}>Codes</AdminLink>
          <AdminLink href={"/admin/users" as Route}>Users</AdminLink>
          <Link
            href="/repos"
            className="text-[var(--color-muted)] transition-colors hover:text-[var(--color-foreground)]"
          >
            ← Back to app
          </Link>
        </nav>
      </header>
      <main className="flex-1 px-6 py-8 md:px-10">
        <div className="mx-auto max-w-5xl">{children}</div>
      </main>
    </div>
  );
}

function AdminLink({ href, children }: { href: Route; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      className="text-[var(--color-foreground)] transition-colors hover:text-[var(--color-accent)]"
    >
      {children}
    </Link>
  );
}
