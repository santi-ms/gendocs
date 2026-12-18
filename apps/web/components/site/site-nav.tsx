import Link from "next/link";

import { LogoLockup } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";

export function SiteNav() {
  return (
    <nav className="bg-[var(--color-background)]/80 sticky top-0 z-50 w-full border-b border-[var(--color-border)] backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-6">
        <div className="flex items-center gap-8">
          <Link href="/">
            <LogoLockup />
          </Link>
          <div className="hidden gap-6 text-sm md:flex">
            <Link
              href="#pricing"
              className="text-[var(--color-muted)] transition-colors hover:text-[var(--color-foreground)]"
            >
              Pricing
            </Link>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="sm" asChild>
            <Link href="/sign-in">Sign in</Link>
          </Button>
          <Button variant="light" size="sm" asChild>
            <Link href="/sign-in">Sign up with GitHub</Link>
          </Button>
        </div>
      </div>
    </nav>
  );
}
