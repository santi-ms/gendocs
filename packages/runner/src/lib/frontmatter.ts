import matter from "gray-matter";

import type { DocFrontmatter } from "@gendocs/core";

/**
 * Parse frontmatter from a Markdown string. Returns null fields if absent.
 */
export function parseFrontmatter(raw: string): {
  data: Partial<DocFrontmatter>;
  body: string;
} {
  const parsed = matter(raw);
  return {
    data: parsed.data as Partial<DocFrontmatter>,
    body: parsed.content,
  };
}

/**
 * Re-serialize a Markdown file with the given frontmatter and body.
 */
export function stringifyFrontmatter(data: DocFrontmatter, body: string): string {
  return matter.stringify(
    body.startsWith("\n") ? body : "\n" + body,
    data as unknown as Record<string, unknown>,
  );
}
