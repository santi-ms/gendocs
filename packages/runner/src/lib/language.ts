/**
 * Map a file extension to a short language identifier.
 * Returns "binary" for unknown / non-textual extensions; "unknown" otherwise.
 */
const MAP: Record<string, string> = {
  ".ts": "ts",
  ".tsx": "tsx",
  ".js": "js",
  ".jsx": "jsx",
  ".mjs": "js",
  ".cjs": "js",
  ".py": "py",
  ".rb": "rb",
  ".go": "go",
  ".rs": "rs",
  ".java": "java",
  ".kt": "kt",
  ".swift": "swift",
  ".c": "c",
  ".cpp": "cpp",
  ".cc": "cpp",
  ".h": "c",
  ".hpp": "cpp",
  ".cs": "cs",
  ".php": "php",
  ".sh": "sh",
  ".bash": "sh",
  ".zsh": "sh",
  ".sql": "sql",
  ".md": "md",
  ".mdx": "mdx",
  ".json": "json",
  ".yaml": "yaml",
  ".yml": "yaml",
  ".toml": "toml",
  ".html": "html",
  ".css": "css",
  ".scss": "scss",
};

const BINARY = new Set([
  ".png",
  ".jpg",
  ".jpeg",
  ".gif",
  ".webp",
  ".ico",
  ".svg",
  ".woff",
  ".woff2",
  ".ttf",
  ".otf",
  ".eot",
  ".mp3",
  ".mp4",
  ".wav",
  ".webm",
  ".zip",
  ".tar",
  ".gz",
  ".7z",
  ".pdf",
  ".bin",
  ".exe",
  ".dll",
]);

export function languageFromExt(ext: string): string {
  const lower = ext.toLowerCase();
  if (MAP[lower]) return MAP[lower]!;
  if (BINARY.has(lower)) return "binary";
  return "unknown";
}
