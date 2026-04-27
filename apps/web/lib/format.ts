/**
 * Compact "x ago" string suitable for table cells. Mirrors GitHub's UX:
 * <1m → "just now", <1h → "Xm ago", <1d → "Xh ago", <30d → "Xd ago",
 * older → ISO date.
 */
export function timeAgo(d: Date | string | null | undefined, now: Date = new Date()): string {
  if (!d) return "—";
  const date = typeof d === "string" ? new Date(d) : d;
  if (Number.isNaN(date.getTime())) return "—";

  const diffMs = now.getTime() - date.getTime();
  if (diffMs < 0) return "just now";
  const sec = Math.floor(diffMs / 1000);
  if (sec < 60) return "just now";
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min}m ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h ago`;
  const day = Math.floor(hr / 24);
  if (day < 30) return `${day}d ago`;
  return date.toISOString().slice(0, 10);
}

/** Truncate a SHA to 7 chars for display. */
export function shortSha(sha: string | null | undefined): string {
  if (!sha) return "";
  return sha.slice(0, 7);
}

/** Format a USD cost like "$0.38" / "$1.24". */
export function formatCost(cost: number | null | undefined): string {
  if (cost == null) return "—";
  if (cost === 0) return "$0";
  return `$${cost.toFixed(cost < 1 ? 4 : 2)}`;
}

/** Format token counts compactly: 1234 → "1.2k", 56000 → "56k". */
export function formatTokens(n: number | null | undefined): string {
  if (n == null) return "—";
  if (n < 1000) return n.toString();
  if (n < 10_000) return `${(n / 1000).toFixed(1)}k`;
  if (n < 1_000_000) return `${Math.round(n / 1000)}k`;
  return `${(n / 1_000_000).toFixed(1)}M`;
}
