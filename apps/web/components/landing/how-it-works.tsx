const STEPS = [
  {
    n: "01",
    title: "Connect your repo",
    body: "Install the GitHub App. Gendocs reads your source code with the minimum permissions required.",
  },
  {
    n: "02",
    title: "We generate /docs",
    body: "A fresh /docs folder appears in your repo with structured Markdown — one file per area of the codebase.",
  },
  {
    n: "03",
    title: "Every PR keeps it fresh",
    body: "When code changes, Gendocs detects what was affected and opens a PR updating only the relevant docs.",
  },
];

export function HowItWorks() {
  return (
    <section className="border-b border-[var(--color-border)]">
      <div className="mx-auto max-w-7xl px-6 py-24">
        <div className="mb-12 text-center">
          <h2 className="text-2xl font-semibold tracking-tight text-[var(--color-foreground)] md:text-3xl">
            How it works
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-sm text-[var(--color-muted)]">
            Three steps. The third is the one that actually matters.
          </p>
        </div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {STEPS.map((step) => (
            <div
              key={step.n}
              className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-6 transition-colors hover:border-[var(--color-border-strong)]"
            >
              <div className="mb-4 font-mono text-xs text-[var(--color-accent)]">{step.n}</div>
              <h3 className="mb-2 text-base font-medium text-[var(--color-foreground)]">
                {step.title}
              </h3>
              <p className="text-sm text-[var(--color-muted)]">{step.body}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
