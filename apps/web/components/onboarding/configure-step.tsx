"use client";

import { useMemo, useState } from "react";
import { Copy, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import {
  DEFAULT_CONFIG,
  type DocLanguage,
  type GendocsConfig,
  type PrStrategy,
} from "@gendocs/core";

interface Props {
  repoName: string;
  onBack: () => void;
  onFinish: (config: GendocsConfig) => void;
}

export function ConfigureStep({ repoName, onBack, onFinish }: Props) {
  const [outputDir, setOutputDir] = useState(DEFAULT_CONFIG.output.dir);
  const [include, setInclude] = useState<string[]>(DEFAULT_CONFIG.include);
  const [exclude, setExclude] = useState<string[]>(DEFAULT_CONFIG.exclude);
  const [language, setLanguage] = useState<DocLanguage>(DEFAULT_CONFIG.language);
  const [strategy, setStrategy] = useState<PrStrategy>(DEFAULT_CONFIG.pr.strategy);
  const [targetBranch, setTargetBranch] = useState(DEFAULT_CONFIG.pr.targetBranch ?? "main");

  const [includeDraft, setIncludeDraft] = useState("");
  const [excludeDraft, setExcludeDraft] = useState("");

  const config = useMemo<GendocsConfig>(
    () => ({
      version: 1,
      output: { dir: outputDir, style: "detailed" },
      include,
      exclude,
      language,
      pr: {
        strategy,
        branchName: DEFAULT_CONFIG.pr.branchName,
        targetBranch,
      },
    }),
    [outputDir, include, exclude, language, strategy, targetBranch],
  );

  const json = JSON.stringify(config, null, 2);

  const addChip = (
    setter: React.Dispatch<React.SetStateAction<string[]>>,
    draft: string,
    setDraft: React.Dispatch<React.SetStateAction<string>>,
  ) => {
    const value = draft.trim();
    if (!value) return;
    setter((prev) => (prev.includes(value) ? prev : [...prev, value]));
    setDraft("");
  };

  const removeChip = (
    setter: React.Dispatch<React.SetStateAction<string[]>>,
    value: string,
  ) => {
    setter((prev) => prev.filter((v) => v !== value));
  };

  return (
    <div className="px-6 py-10">
      <div className="mb-6">
        <h2 className="text-xl font-semibold tracking-tight text-[var(--color-foreground)]">
          Configure <span className="font-mono text-[var(--color-foreground)]">{repoName}</span>
        </h2>
        <p className="mt-2 text-sm text-[var(--color-muted)]">
          These settings live in <code className="font-mono">gendocs.config.json</code> at the
          root of your repo. You can change them later.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
        {/* Form */}
        <div className="flex flex-col gap-5">
          <div className="flex flex-col gap-2">
            <Label htmlFor="output-dir">Output directory</Label>
            <Input
              id="output-dir"
              mono
              value={outputDir}
              onChange={(e) => setOutputDir(e.target.value)}
            />
          </div>

          <ChipField
            label="Include globs"
            chips={include}
            draft={includeDraft}
            onDraftChange={setIncludeDraft}
            onAdd={() => addChip(setInclude, includeDraft, setIncludeDraft)}
            onRemove={(v) => removeChip(setInclude, v)}
          />

          <ChipField
            label="Exclude globs"
            chips={exclude}
            draft={excludeDraft}
            onDraftChange={setExcludeDraft}
            onAdd={() => addChip(setExclude, excludeDraft, setExcludeDraft)}
            onRemove={(v) => removeChip(setExclude, v)}
          />

          <div className="grid grid-cols-2 gap-4">
            <div className="flex flex-col gap-2">
              <Label>Language</Label>
              <Toggle
                options={[
                  { value: "en", label: "English" },
                  { value: "es", label: "Español" },
                ]}
                value={language}
                onChange={(v) => setLanguage(v as DocLanguage)}
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="target-branch">Target branch</Label>
              <Input
                id="target-branch"
                mono
                value={targetBranch}
                onChange={(e) => setTargetBranch(e.target.value)}
              />
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <Label>PR strategy</Label>
            <div className="flex flex-col gap-3">
              <RadioOption
                checked={strategy === "rolling"}
                onChange={() => setStrategy("rolling")}
                title="Rolling"
                hint="One PR per repo, kept up to date as code changes. Less noise."
              />
              <RadioOption
                checked={strategy === "per-merge"}
                onChange={() => setStrategy("per-merge")}
                title="Per-merge"
                hint="A new PR each time main moves forward. More granular history."
              />
            </div>
          </div>
        </div>

        {/* JSON preview */}
        <div className="flex h-fit flex-col">
          <div className="flex items-center justify-between rounded-t-[var(--radius-md)] border border-b-0 border-[var(--color-border)] bg-[var(--color-surface-elevated)] px-4 py-2">
            <span className="font-mono text-xs text-[var(--color-muted)]">
              gendocs.config.json
            </span>
            <button
              type="button"
              onClick={() => navigator.clipboard?.writeText(json)}
              className="text-[var(--color-muted)] transition-colors hover:text-[var(--color-foreground)]"
              aria-label="Copy JSON"
            >
              <Copy className="size-3.5" />
            </button>
          </div>
          <pre className="overflow-auto rounded-b-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-background)] p-4 font-mono text-xs leading-relaxed text-[var(--color-muted)]">
            <SyntaxHighlightedJson value={config} />
          </pre>
        </div>
      </div>

      <div className="mt-8 flex items-center justify-between">
        <Button variant="ghost" size="sm" onClick={onBack}>
          Back
        </Button>
        <Button variant="primary" size="md" onClick={() => onFinish(config)}>
          Finish setup
        </Button>
      </div>
    </div>
  );
}

/* ---------- helpers ---------- */

function ChipField({
  label,
  chips,
  draft,
  onDraftChange,
  onAdd,
  onRemove,
}: {
  label: string;
  chips: string[];
  draft: string;
  onDraftChange: (v: string) => void;
  onAdd: () => void;
  onRemove: (v: string) => void;
}) {
  return (
    <div className="flex flex-col gap-2">
      <Label>{label}</Label>
      <div className="flex flex-wrap items-center gap-2 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-background)] p-2">
        {chips.map((chip) => (
          <span
            key={chip}
            className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-0.5 font-mono text-xs text-[var(--color-foreground)]"
          >
            {chip}
            <button
              type="button"
              onClick={() => onRemove(chip)}
              className="text-[var(--color-muted)] transition-colors hover:text-[var(--color-foreground)]"
              aria-label={`Remove ${chip}`}
            >
              <X className="size-3" />
            </button>
          </span>
        ))}
        <input
          type="text"
          value={draft}
          onChange={(e) => onDraftChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === ",") {
              e.preventDefault();
              onAdd();
            }
          }}
          placeholder={chips.length === 0 ? "type a glob and press Enter" : ""}
          className="min-w-[120px] flex-1 bg-transparent font-mono text-xs text-[var(--color-foreground)] outline-none placeholder:text-[var(--color-muted-strong)]"
        />
      </div>
    </div>
  );
}

function Toggle<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <div className="flex rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-background)] p-1">
      {options.map((opt) => (
        <button
          key={opt.value}
          type="button"
          onClick={() => onChange(opt.value)}
          className={cn(
            "flex-1 rounded-[var(--radius-sm)] px-2 py-1 text-xs font-medium transition-colors",
            value === opt.value
              ? "bg-[var(--color-surface-elevated)] text-[var(--color-foreground)]"
              : "text-[var(--color-muted)] hover:text-[var(--color-foreground)]",
          )}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}

function RadioOption({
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

/**
 * Minimal JSON syntax highlighter — keys in accent green, strings in foreground.
 * Avoids dragging in a full highlighter library for one preview block.
 */
function SyntaxHighlightedJson({ value }: { value: unknown }) {
  const lines = JSON.stringify(value, null, 2).split("\n");
  return (
    <>
      {lines.map((line, i) => (
        <div key={i}>{renderLine(line)}</div>
      ))}
    </>
  );
}

function renderLine(line: string) {
  const keyMatch = line.match(/^(\s*)"([^"]+)"(\s*:\s*)(.*)$/);
  if (keyMatch) {
    const [, indent, key, colon, rest] = keyMatch;
    return (
      <>
        {indent}
        <span className="text-[var(--color-accent)]">&quot;{key}&quot;</span>
        {colon}
        {renderValue(rest ?? "")}
      </>
    );
  }
  return <>{renderValue(line)}</>;
}

function renderValue(value: string) {
  return value.replace(/"([^"]*)"/g, (_, s) => `__STR__${s}__ENDSTR__`).split(/(__STR__.*?__ENDSTR__)/).map((part, i) => {
    const m = part.match(/^__STR__(.*?)__ENDSTR__$/);
    if (m) {
      return (
        <span key={i} className="text-[var(--color-foreground)]">
          &quot;{m[1]}&quot;
        </span>
      );
    }
    return <span key={i}>{part}</span>;
  });
}
