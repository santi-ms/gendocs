import Link from "next/link";
import { ArrowUpRight, Github } from "lucide-react";

import { Button } from "@/components/ui/button";

export function Hero() {
  return (
    <section className="relative overflow-hidden border-b border-[var(--color-border)]">
      {/* Decorative dot grid */}
      <div
        aria-hidden="true"
        className="bg-dot-grid mask-radial-fade pointer-events-none absolute inset-0"
      />

      <div className="relative mx-auto max-w-4xl px-6 py-28 text-center md:py-36">
        <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-1 text-xs text-[var(--color-muted)]">
          <span className="size-1.5 rounded-full bg-[var(--color-accent)]" />
          Now in private beta
        </div>
        <h1 className="text-balance text-4xl font-semibold tracking-tight text-[var(--color-foreground)] md:text-5xl md:leading-[1.1]">
          Documentation that updates itself.
        </h1>
        <p className="mx-auto mt-6 max-w-2xl text-pretty text-base text-[var(--color-muted)] md:text-lg">
          Gendocs reads your repo, generates a{" "}
          <code className="font-mono text-[var(--color-foreground)]">/docs</code> folder, and opens
          a Pull Request every time your code changes. No hosting, no lock-in — just Markdown in
          your repo.
        </p>
        <div className="mt-10 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <Button variant="primary" size="lg" asChild>
            <Link href="/sign-in">
              Start for free
              <ArrowUpRight className="size-4" />
            </Link>
          </Button>
          <Button variant="secondary" size="lg" asChild>
            <Link href="https://github.com">
              <Github className="size-4" />
              View on GitHub
            </Link>
          </Button>
        </div>
      </div>
    </section>
  );
}
