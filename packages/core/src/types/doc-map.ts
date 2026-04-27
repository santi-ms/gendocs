/**
 * Mapping from code paths to documentation files. Derived from frontmatter
 * found in each `.md` under the configured output dir.
 * Source of truth: spec/phase-0.md §5.2.
 */

export interface DocSyncMetadata {
  sourceCommit: string;
  docHash: string;
}

export interface DocEntry {
  docPath: string;
  title: string;
  description?: string;
  source: string[];
  generated: boolean;
  lastSync?: DocSyncMetadata;
}

export interface DocMap {
  generatedAt: string;
  entries: DocEntry[];
}

/**
 * Frontmatter shape written into generated `.md` files. Mirrors `DocEntry`
 * but is the on-disk representation, so fields are flat YAML-friendly.
 */
export interface DocFrontmatter {
  title: string;
  description?: string;
  source: string[];
  generated: boolean;
  lastSync?: {
    sourceCommit: string;
    docHash: string;
  };
}
