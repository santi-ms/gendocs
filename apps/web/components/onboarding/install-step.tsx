import { Github } from "lucide-react";

import { Button } from "@/components/ui/button";

interface Props {
  onNext: () => void;
}

export function InstallStep({ onNext }: Props) {
  return (
    <div className="flex flex-col items-center px-6 py-14 text-center">
      <div className="mb-6 flex size-14 items-center justify-center rounded-full border border-[var(--color-border)] bg-[var(--color-background)]">
        <Github className="size-6 text-[var(--color-foreground)]" />
      </div>
      <h1 className="text-2xl font-semibold tracking-tight text-[var(--color-foreground)]">
        Install the Gendocs GitHub App
      </h1>
      <p className="mx-auto mt-3 max-w-md text-sm text-[var(--color-muted)]">
        Gendocs needs read access to the repos you want to document and write access to open
        Pull Requests. We request only the minimum permissions required.
      </p>
      <div className="mt-8 flex flex-col items-center gap-3">
        <Button variant="light" size="lg" onClick={onNext}>
          <Github className="size-4" />
          Install Gendocs App
        </Button>
        <button
          type="button"
          onClick={onNext}
          className="text-xs text-[var(--color-muted)] underline-offset-4 transition-colors hover:text-[var(--color-foreground)] hover:underline"
        >
          Already installed — continue
        </button>
      </div>
    </div>
  );
}
