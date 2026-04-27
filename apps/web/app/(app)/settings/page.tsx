"use client";

import { useState } from "react";
import { Trash2 } from "lucide-react";

import { AppTopbar } from "@/components/app-shell/app-topbar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { WORKSPACE_SETTINGS } from "@/lib/mock-data";
import type { DocLanguage, PrStrategy } from "@gendocs/core";

const TABS = ["General", "Members", "Billing", "Danger zone"] as const;
type Tab = (typeof TABS)[number];

export default function SettingsPage() {
  const [tab, setTab] = useState<Tab>("General");

  return (
    <>
      <AppTopbar crumbs={[{ label: "Settings" }]} />

      <main className="flex-1 px-4 pb-12 pt-20 sm:px-6 md:px-8">
        <div className="mx-auto max-w-3xl">
          <div className="mb-6">
            <h1 className="text-2xl font-semibold tracking-tight text-[var(--color-foreground)]">
              Settings
            </h1>
            <p className="mt-1.5 text-sm text-[var(--color-muted)]">
              Manage your workspace configuration and preferences.
            </p>
          </div>

          <div className="mb-8 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-elevated)]/40 px-4 py-3 text-xs text-[var(--color-muted)]">
            <span className="font-medium text-[var(--color-foreground)]">Preview only.</span>{" "}
            Settings don&apos;t persist yet — changes you make here disappear on reload.
            Wiring the form to the database is the next milestone.
          </div>

          {/* Tabs (horizontal scroll on narrow screens) */}
          <div className="mb-8 -mx-4 overflow-x-auto border-b border-[var(--color-border)] sm:mx-0">
            <div className="flex min-w-max gap-6 px-4 sm:px-0">
              {TABS.map((t) => {
                const isDanger = t === "Danger zone";
                return (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setTab(t)}
                    className={cn(
                      "-mb-px shrink-0 whitespace-nowrap border-b-2 pb-2 text-sm font-medium transition-colors",
                      tab === t
                        ? isDanger
                          ? "border-[var(--color-danger)] text-[var(--color-danger)]"
                          : "border-[var(--color-accent)] text-[var(--color-foreground)]"
                        : isDanger
                          ? "border-transparent text-[var(--color-danger)]/70 hover:text-[var(--color-danger)]"
                          : "border-transparent text-[var(--color-muted)] hover:text-[var(--color-foreground)]",
                    )}
                  >
                    {t}
                  </button>
                );
              })}
            </div>
          </div>

          {tab === "General" && <GeneralTab />}
          {tab === "Members" && <StubTab title="Members" body="Invite teammates and manage roles. Coming soon." />}
          {tab === "Billing" && (
            <StubTab title="Billing" body="Manage your plan, payment method, and invoices. Coming soon." />
          )}
          {tab === "Danger zone" && <DangerTab />}
        </div>
      </main>
    </>
  );
}

/* ---------- Tabs ---------- */

function GeneralTab() {
  const [name, setName] = useState(WORKSPACE_SETTINGS.name);
  const [slug, setSlug] = useState(WORKSPACE_SETTINGS.slug);
  const [language, setLanguage] = useState<DocLanguage>(WORKSPACE_SETTINGS.defaultLanguage);
  const [strategy, setStrategy] = useState<PrStrategy>(WORKSPACE_SETTINGS.defaultStrategy);

  return (
    <div className="flex flex-col gap-6">
      {/* Workspace card */}
      <Card title="Workspace">
        <div className="flex flex-col gap-5">
          <div className="flex flex-col gap-2">
            <Label htmlFor="ws-name">Name</Label>
            <Input id="ws-name" value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="ws-slug">Slug</Label>
            <div className="flex items-stretch overflow-hidden rounded-[var(--radius-sm)] border border-[var(--color-border)] focus-within:border-[var(--color-muted)]">
              <span className="flex items-center bg-[var(--color-surface-elevated)] px-3 font-mono text-sm text-[var(--color-muted)]">
                /
              </span>
              <input
                id="ws-slug"
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
                className="flex-1 bg-[var(--color-background)] px-3 py-1.5 font-mono text-sm text-[var(--color-foreground)] focus:outline-none"
              />
            </div>
          </div>
        </div>
        <div className="mt-6 flex justify-end border-t border-[var(--color-border)] pt-4">
          <Button variant="light" size="sm">
            Save changes
          </Button>
        </div>
      </Card>

      {/* Defaults card */}
      <Card title="Defaults">
        <div className="flex flex-col gap-6">
          {/* Default language */}
          <div className="flex items-start justify-between gap-6">
            <div>
              <div className="text-sm font-medium text-[var(--color-foreground)]">
                Default language
              </div>
              <p className="mt-1 text-xs text-[var(--color-muted)]">
                Set the primary language for newly connected repos.
              </p>
            </div>
            <div className="flex shrink-0 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-background)] p-0.5">
              {(["en", "es"] as const).map((l) => (
                <button
                  key={l}
                  type="button"
                  onClick={() => setLanguage(l)}
                  className={cn(
                    "rounded-[var(--radius-sm)] px-3 py-1 text-xs font-medium transition-colors",
                    language === l
                      ? "bg-[var(--color-surface-elevated)] text-[var(--color-foreground)]"
                      : "text-[var(--color-muted)] hover:text-[var(--color-foreground)]",
                  )}
                >
                  {l.toUpperCase()}
                </button>
              ))}
            </div>
          </div>

          <hr className="border-[var(--color-border)]" />

          {/* PR strategy */}
          <div>
            <div className="text-sm font-medium text-[var(--color-foreground)]">PR strategy</div>
            <p className="mt-1 text-xs text-[var(--color-muted)]">
              How documentation updates are merged for newly connected repos.
            </p>
            <div className="mt-4 flex flex-col gap-3">
              <StrategyOption
                checked={strategy === "rolling"}
                onChange={() => setStrategy("rolling")}
                title="Rolling updates"
                hint="Batch changes into a single PR that stays open and gets updated as code moves."
              />
              <StrategyOption
                checked={strategy === "per-merge"}
                onChange={() => setStrategy("per-merge")}
                title="Per-merge"
                hint="Generate a docs PR for every merge into the target branch."
              />
            </div>
          </div>
        </div>
      </Card>
    </div>
  );
}

function DangerTab() {
  const [confirm, setConfirm] = useState("");
  const matches = confirm === WORKSPACE_SETTINGS.slug;
  return (
    <div className="rounded-[var(--radius-md)] border border-[var(--color-danger)]/40 bg-[var(--color-surface)] p-6">
      <div className="flex items-start gap-3">
        <div className="flex size-9 shrink-0 items-center justify-center rounded-[var(--radius-sm)] bg-[var(--color-danger)]/10 text-[var(--color-danger)]">
          <Trash2 className="size-4" />
        </div>
        <div className="flex-1">
          <div className="text-sm font-semibold text-[var(--color-foreground)]">
            Delete workspace
          </div>
          <p className="mt-1 text-xs text-[var(--color-muted)]">
            This permanently removes the workspace, disconnects all repos, and deletes your usage
            history. Generated docs in your repos are not affected. This action cannot be undone.
          </p>
          <div className="mt-4 flex flex-col gap-2">
            <Label htmlFor="confirm-slug">
              Type <span className="font-mono">{WORKSPACE_SETTINGS.slug}</span> to confirm
            </Label>
            <Input
              id="confirm-slug"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              mono
            />
          </div>
          <div className="mt-4 flex justify-end">
            <button
              type="button"
              disabled={!matches}
              className={cn(
                "inline-flex h-8 items-center rounded-[var(--radius-sm)] px-3 text-xs font-medium transition-colors",
                matches
                  ? "bg-[var(--color-danger)] text-white hover:opacity-90"
                  : "cursor-not-allowed bg-[var(--color-surface-elevated)] text-[var(--color-muted-strong)]",
              )}
            >
              Delete workspace
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function StubTab({ title, body }: { title: string; body: string }) {
  return (
    <Card title={title}>
      <p className="text-sm text-[var(--color-muted)]">{body}</p>
    </Card>
  );
}

/* ---------- Helpers ---------- */

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)]">
      <header className="border-b border-[var(--color-border)] px-5 py-3">
        <h2 className="text-sm font-medium text-[var(--color-foreground)]">{title}</h2>
      </header>
      <div className="p-5">{children}</div>
    </section>
  );
}

function StrategyOption({
  checked,
  onChange,
  title,
  hint,
}: {
  checked: boolean;
  onChange: () => void;
  title: string;
  hint: string;
}) {
  return (
    <button
      type="button"
      onClick={onChange}
      className={cn(
        "flex items-start gap-3 rounded-[var(--radius-sm)] border p-3 text-left transition-colors",
        checked
          ? "border-[var(--color-accent)] bg-[var(--color-surface-elevated)]"
          : "border-[var(--color-border)] hover:border-[var(--color-border-strong)]",
      )}
    >
      <div
        className={cn(
          "mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full border transition-colors",
          checked
            ? "border-[var(--color-accent)] bg-[var(--color-accent)]"
            : "border-[var(--color-border-strong)]",
        )}
      >
        {checked && (
          <span className="size-1.5 rounded-full bg-[var(--color-accent-foreground)]" />
        )}
      </div>
      <div>
        <div className="text-sm font-medium text-[var(--color-foreground)]">{title}</div>
        <div className="mt-0.5 text-xs text-[var(--color-muted)]">{hint}</div>
      </div>
    </button>
  );
}
