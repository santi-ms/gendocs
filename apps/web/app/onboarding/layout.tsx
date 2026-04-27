import Link from "next/link";

import { LogoLockup } from "@/components/brand/logo";

export default function OnboardingLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="flex items-center justify-center border-b border-[var(--color-border)] py-5">
        <Link href="/">
          <LogoLockup />
        </Link>
      </header>
      <main className="flex flex-1 justify-center px-6 py-10 md:py-16">{children}</main>
    </div>
  );
}
