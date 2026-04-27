import Link from "next/link";
import { Github } from "lucide-react";

import { LogoMark } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";

interface PageProps {
  searchParams: Promise<{ next?: string; error?: string }>;
}

export default async function SignInPage({ searchParams }: PageProps) {
  const { next, error } = await searchParams;
  const loginHref = next
    ? `/api/auth/login?next=${encodeURIComponent(next)}`
    : "/api/auth/login";

  return (
    <main className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden px-6">
      {/* Ambient gradient */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-40"
        style={{
          background:
            "radial-gradient(ellipse 80% 50% at 50% 0%, rgba(34, 197, 94, 0.08), transparent 60%)",
        }}
      />

      <div className="relative z-10 flex w-full max-w-sm flex-col items-center">
        {/* Logo + heading */}
        <div className="mb-10 flex flex-col items-center text-center">
          <div className="mb-5 flex size-12 items-center justify-center rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)]">
            <LogoMark size={24} className="text-[var(--color-foreground)]" />
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-[var(--color-foreground)]">
            Sign in to Gendocs
          </h1>
          <p className="mt-2 max-w-[260px] text-sm text-[var(--color-muted)]">
            Continue with the GitHub account you want to connect to your repos.
          </p>
        </div>

        {/* Auth card */}
        <div className="w-full rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-6">
          <Button variant="light" size="lg" className="w-full" asChild>
            <a href={loginHref}>
              <Github className="size-4" />
              Continue with GitHub
            </a>
          </Button>
          {error && (
            <p className="mt-4 text-center text-xs text-[var(--color-danger)]">
              Sign-in failed ({error}). Try again.
            </p>
          )}
          <p className="mt-4 text-center text-xs text-[var(--color-muted)]">
            We only request the permissions Gendocs needs to read your code and open PRs.
          </p>
        </div>

        {/* Terms */}
        <p className="mt-8 max-w-[300px] text-center text-xs text-[var(--color-muted)]">
          By continuing, you agree to our{" "}
          <Link
            href="#"
            className="underline underline-offset-4 transition-colors hover:text-[var(--color-foreground)]"
          >
            Terms of Service
          </Link>{" "}
          and{" "}
          <Link
            href="#"
            className="underline underline-offset-4 transition-colors hover:text-[var(--color-foreground)]"
          >
            Privacy Policy
          </Link>
          .
        </p>
      </div>
    </main>
  );
}
