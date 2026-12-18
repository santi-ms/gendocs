"use client";

import { useMemo, useState } from "react";
import { Search } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

interface Repo {
  name: string;
  language: string;
  languageColor: string;
  lastCommit: string;
}

const MOCK_REPOS: Repo[] = [
  {
    name: "santi/api-gateway-service",
    language: "TS",
    languageColor: "#3178C6",
    lastCommit: "2m ago",
  },
  {
    name: "santi/core-auth-rust",
    language: "Rust",
    languageColor: "#DEA584",
    lastCommit: "1h ago",
  },
  { name: "santi/web-dashboard", language: "TSX", languageColor: "#3178C6", lastCommit: "4h ago" },
  { name: "santi/billing-worker", language: "Go", languageColor: "#00ADD8", lastCommit: "1d ago" },
  { name: "santi/marketing-site", language: "TSX", languageColor: "#3178C6", lastCommit: "3d ago" },
];

interface Props {
  onConnect: (repoName: string) => void;
  onBack: () => void;
}

export function ReposStep({ onConnect, onBack }: Props) {
  const [query, setQuery] = useState("");

  const filtered = useMemo(
    () => MOCK_REPOS.filter((r) => r.name.toLowerCase().includes(query.toLowerCase())),
    [query],
  );

  return (
    <div className="px-6 py-10">
      <div className="mb-6">
        <h2 className="text-xl font-semibold tracking-tight text-[var(--color-foreground)]">
          Pick a repository
        </h2>
        <p className="mt-2 text-sm text-[var(--color-muted)]">
          Connect one repo to start. You can add more later from the dashboard.
        </p>
      </div>

      <div className="mb-4 max-w-sm">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[var(--color-muted)]" />
          <Input
            placeholder="Search repositories..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="pl-9"
          />
        </div>
      </div>

      <div className="overflow-hidden rounded-[var(--radius-md)] border border-[var(--color-border)]">
        <table className="w-full text-left">
          <thead className="border-b border-[var(--color-border)] bg-[var(--color-surface-elevated)]">
            <tr className="text-[11px] uppercase tracking-wider text-[var(--color-muted)]">
              <th className="px-4 py-3 font-medium">Repo</th>
              <th className="px-4 py-3 font-medium">Language</th>
              <th className="px-4 py-3 font-medium">Last commit</th>
              <th className="px-4 py-3 text-right font-medium" />
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--color-border)]">
            {filtered.map((repo) => (
              <tr
                key={repo.name}
                className="transition-colors hover:bg-[var(--color-surface-elevated)]"
              >
                <td className="px-4 py-3 font-mono text-sm text-[var(--color-foreground)]">
                  {repo.name}
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2">
                    <span
                      className="size-2 rounded-full"
                      style={{ backgroundColor: repo.languageColor }}
                    />
                    <span className="text-xs text-[var(--color-muted)]">{repo.language}</span>
                  </div>
                </td>
                <td className="px-4 py-3 text-xs text-[var(--color-muted)]">{repo.lastCommit}</td>
                <td className="px-4 py-3 text-right">
                  <Button variant="secondary" size="sm" onClick={() => onConnect(repo.name)}>
                    Connect
                  </Button>
                </td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={4} className="px-4 py-8 text-center text-xs text-[var(--color-muted)]">
                  No repositories match &ldquo;{query}&rdquo;.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="mt-6 flex justify-start">
        <Button variant="ghost" size="sm" onClick={onBack}>
          Back
        </Button>
      </div>
    </div>
  );
}
