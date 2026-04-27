"use client";

import { motion } from "motion/react";
import { ChevronRight, GitMerge } from "lucide-react";

const PR_FILES = [
  { path: "docs/api/endpoints.md", action: "Updated" },
  { path: "docs/models/user.md", action: "Updated" },
  { path: "docs/auth/sessions.md", action: "Created" },
];

const SOURCE_FILES = [
  "src/api/routes.ts",
  "src/models/user.schema.ts",
  "src/auth/sessions.ts",
];

export function WorkflowPreview() {
  return (
    <section className="border-b border-[var(--color-border)]">
      <div className="mx-auto max-w-5xl px-6 py-24">
        <div className="mb-10">
          <h2 className="text-2xl font-semibold tracking-tight text-[var(--color-foreground)] md:text-3xl">
            What a PR looks like
          </h2>
          <p className="mt-3 max-w-2xl text-sm text-[var(--color-muted)]">
            Every change to your codebase produces a Pull Request your team reviews like any other.
          </p>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-80px" }}
          transition={{ duration: 0.5, ease: "easeOut" }}
          className="overflow-hidden rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)]"
        >
          {/* Window chrome */}
          <div className="flex items-center border-b border-[var(--color-border)] bg-[var(--color-background)] px-4 py-2">
            <div className="mr-4 flex gap-1.5">
              <div className="size-2.5 rounded-full bg-[var(--color-border)]" />
              <div className="size-2.5 rounded-full bg-[var(--color-border)]" />
              <div className="size-2.5 rounded-full bg-[var(--color-border)]" />
            </div>
            <div className="font-mono text-xs text-[var(--color-muted)]">
              gendocs-bot / update-api-docs
            </div>
          </div>

          {/* PR body */}
          <div className="p-6 font-mono text-sm leading-relaxed text-[var(--color-foreground)]">
            <div className="mb-6 border-b border-[var(--color-border)] pb-4">
              <h3 className="mb-2 font-sans text-lg font-semibold text-[var(--color-foreground)]">
                Update API documentation
              </h3>
              <div className="flex items-center gap-2 text-xs text-[var(--color-muted)]">
                <span className="size-2 rounded-full bg-[var(--color-info)]" />
                Open
                <span className="mx-1">·</span>
                gendocs-bot wants to merge 1 commit into{" "}
                <code className="text-[var(--color-foreground)]">main</code>
              </div>
            </div>

            <p className="mb-6 font-sans text-sm text-[var(--color-muted)]">
              This PR updates the documentation to reflect recent changes in{" "}
              <code className="text-[var(--color-foreground)]">src/api</code> and{" "}
              <code className="text-[var(--color-foreground)]">src/auth</code>.
            </p>

            <h4 className="mb-3 font-sans text-sm font-semibold text-[var(--color-foreground)]">
              Changes
            </h4>
            <table className="mb-6 w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-[var(--color-border)] text-xs uppercase tracking-wider text-[var(--color-muted)]">
                  <th className="py-2 font-medium">File</th>
                  <th className="py-2 font-medium">Action</th>
                </tr>
              </thead>
              <tbody>
                {PR_FILES.map((file, i) => (
                  <motion.tr
                    key={file.path}
                    initial={{ opacity: 0, x: -8 }}
                    whileInView={{ opacity: 1, x: 0 }}
                    viewport={{ once: true, margin: "-80px" }}
                    transition={{ duration: 0.35, ease: "easeOut", delay: 0.25 + i * 0.12 }}
                    className="border-b border-[var(--color-border)]"
                  >
                    <td className="py-2.5 text-[var(--color-foreground)]">{file.path}</td>
                    <td className="py-2.5">
                      <span
                        className={
                          file.action === "Created"
                            ? "text-[var(--color-info)]"
                            : "text-[var(--color-accent)]"
                        }
                      >
                        {file.action}
                      </span>
                    </td>
                  </motion.tr>
                ))}
              </tbody>
            </table>

            <details className="mb-6 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-background)]">
              <summary className="flex cursor-pointer items-center gap-2 p-3 text-xs text-[var(--color-muted)] transition-colors hover:text-[var(--color-foreground)]">
                <ChevronRight className="size-3.5 transition-transform group-open:rotate-90" />
                Source files that triggered this update ({SOURCE_FILES.length})
              </summary>
              <div className="border-t border-[var(--color-border)] p-3 text-xs text-[var(--color-muted)]">
                <ul className="space-y-1">
                  {SOURCE_FILES.map((path) => (
                    <li key={path}>
                      <code>{path}</code>
                    </li>
                  ))}
                </ul>
              </div>
            </details>

            <div className="flex items-center justify-between border-t border-[var(--color-border)] pt-4">
              <div className="text-xs text-[var(--color-muted)]">
                Generated by gendocs · 1,824 tokens · 3.2s
              </div>
              <button
                type="button"
                className="inline-flex items-center gap-2 rounded-[var(--radius-sm)] bg-[var(--color-accent)] px-3 py-1.5 text-xs font-medium text-[var(--color-accent-foreground)] transition-colors hover:bg-[var(--color-accent-hover)]"
              >
                <GitMerge className="size-3.5" />
                Merge pull request
              </button>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
