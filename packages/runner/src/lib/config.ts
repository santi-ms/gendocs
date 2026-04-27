import { promises as fs } from "node:fs";
import path from "node:path";
import { z } from "zod";

import { DEFAULT_CONFIG, type GendocsConfig } from "@gendocs/core";

import { detectConfig } from "./detect-config";

const ConfigSchema = z.object({
  version: z.literal(1),
  output: z.object({
    dir: z.string().min(1),
    style: z.enum(["concise", "detailed"]).optional(),
  }),
  include: z.array(z.string()).default(DEFAULT_CONFIG.include),
  exclude: z.array(z.string()).default(DEFAULT_CONFIG.exclude),
  language: z.enum(["auto", "en", "es", "pt"]).default(DEFAULT_CONFIG.language),
  pr: z.object({
    strategy: z.enum(["rolling", "per-merge"]),
    branchName: z.string().optional(),
    targetBranch: z.string().optional(),
  }),
  model: z
    .object({
      provider: z.literal("anthropic"),
      name: z.string().min(1),
    })
    .optional(),
});

export const CONFIG_FILENAME = "gendocs.config.json";

export class ConfigError extends Error {
  override name = "ConfigError" as const;
}

export interface LoadConfigResult {
  config: GendocsConfig;
  /** True when no `gendocs.config.json` was found and the config was inferred. */
  inferred: boolean;
}

/**
 * Load the config from a repo path.
 *
 *  - File present → parse + validate, throw ConfigError on bad shape.
 *  - File missing → run `detectConfig` heuristics, return inferred config
 *    with `inferred: true` so the caller can decide whether to write it
 *    back to the repo as part of an init PR.
 */
export async function loadConfig(repoPath: string): Promise<LoadConfigResult> {
  const configPath = path.join(repoPath, CONFIG_FILENAME);
  let raw: string;
  try {
    raw = await fs.readFile(configPath, "utf8");
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT") {
      const inferred = await detectConfig(repoPath);
      return { config: inferred, inferred: true };
    }
    throw err;
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch (err) {
    throw new ConfigError(`${CONFIG_FILENAME} is not valid JSON: ${(err as Error).message}`);
  }

  const result = ConfigSchema.safeParse(parsed);
  if (!result.success) {
    throw new ConfigError(formatZodError(result.error));
  }
  return { config: result.data as GendocsConfig, inferred: false };
}

export async function writeConfig(repoPath: string, config: GendocsConfig): Promise<void> {
  const configPath = path.join(repoPath, CONFIG_FILENAME);
  await fs.writeFile(configPath, JSON.stringify(config, null, 2) + "\n", "utf8");
}

function formatZodError(err: z.ZodError): string {
  return err.errors
    .map((e) => `  • ${e.path.join(".") || "(root)"}: ${e.message}`)
    .join("\n");
}
