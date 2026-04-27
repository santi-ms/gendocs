import Link from "next/link";

export function SiteFooter() {
  const year = new Date().getFullYear();
  return (
    <footer className="border-t border-[var(--color-border)]">
      <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-4 px-6 py-10 text-xs text-[var(--color-muted)] md:flex-row md:items-center">
        <div>© {year} Gendocs. Built for engineers.</div>
        <div className="flex gap-6">
          <Link
            href="https://github.com"
            className="transition-colors hover:text-[var(--color-foreground)]"
          >
            GitHub
          </Link>
          <Link href="#" className="transition-colors hover:text-[var(--color-foreground)]">
            Privacy
          </Link>
          <Link href="#" className="transition-colors hover:text-[var(--color-foreground)]">
            Terms
          </Link>
        </div>
      </div>
    </footer>
  );
}
