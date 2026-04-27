import { commandUpdate } from "./update";

export interface DiffOptions {
  from: string;
  to: string;
  jsonOutput?: boolean;
}

/**
 * `gendocs diff` is a dry-run of `update`. Prints the planned ChangeSet
 * without writing anything to disk.
 */
export async function commandDiff(repoPath: string, opts: DiffOptions): Promise<number> {
  return commandUpdate(repoPath, { ...opts, dryRun: true });
}
