import path from "node:path";
import { promises as fs } from "node:fs";
import pc from "picocolors";

import { CONFIG_FILENAME, ConfigError, loadConfig } from "@gendocs/runner";

export interface ValidateOptions {
  config?: string;
}

export async function commandConfigValidate(
  repoPath: string,
  opts: ValidateOptions,
): Promise<number> {
  const explicit = opts.config ? path.resolve(opts.config) : undefined;
  const baseDir = explicit ? path.dirname(explicit) : path.resolve(repoPath);

  if (explicit) {
    try {
      await fs.access(explicit);
    } catch {
      process.stderr.write(pc.red(`✗ Config file not found: ${explicit}\n`));
      return 1;
    }
  }

  try {
    const { config, inferred } = await loadConfig(baseDir);
    if (inferred) {
      process.stdout.write(
        pc.yellow(`⚠ No ${CONFIG_FILENAME} found — using inferred config.\n`),
      );
    } else {
      process.stdout.write(pc.green(`✓ ${CONFIG_FILENAME} is valid.\n`));
    }
    process.stdout.write(pc.dim(`  PR strategy: ${config.pr.strategy}\n`));
    process.stdout.write(pc.dim(`  Output dir:  ${config.output.dir}\n`));
    process.stdout.write(pc.dim(`  Language:    ${config.language}\n`));
    return 0;
  } catch (err) {
    if (err instanceof ConfigError) {
      process.stderr.write(pc.red(`✗ Invalid ${CONFIG_FILENAME}:\n${err.message}\n`));
      return 1;
    }
    throw err;
  }
}
