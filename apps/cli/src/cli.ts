#!/usr/bin/env node

import { cac } from "cac";

import { commandConfigValidate } from "./commands/config-validate";
import { commandDiff } from "./commands/diff";
import { commandInit } from "./commands/init";
import { commandUpdate } from "./commands/update";

const cli = cac("gendocs");

cli
  .command("init <repoPath>", "Generate documentation from scratch")
  .option("--json", "Emit JobEvents as JSONL on stdout")
  .option("--dry-run", "Plan changes without writing to disk")
  .action(async (repoPath: string, options: { json?: boolean; dryRun?: boolean }) => {
    process.exit(await commandInit(repoPath, { jsonOutput: options.json, dryRun: options.dryRun }));
  });

cli
  .command("update <repoPath>", "Regenerate docs based on a commit range")
  .option("--from <sha>", "Starting commit SHA")
  .option("--to <sha>", "Ending commit SHA")
  .option("--json", "Emit JobEvents as JSONL on stdout")
  .option("--dry-run", "Plan changes without writing to disk")
  .action(
    async (
      repoPath: string,
      options: { from?: string; to?: string; json?: boolean; dryRun?: boolean },
    ) => {
      if (!options.from || !options.to) {
        process.stderr.write("gendocs update requires --from <sha> and --to <sha>\n");
        process.exit(1);
        return;
      }
      process.exit(
        await commandUpdate(repoPath, {
          from: options.from,
          to: options.to,
          jsonOutput: options.json,
          dryRun: options.dryRun,
        }),
      );
    },
  );

cli
  .command("diff <repoPath>", "Print planned changes without writing")
  .option("--from <sha>", "Starting commit SHA")
  .option("--to <sha>", "Ending commit SHA")
  .option("--json", "Emit JobEvents as JSONL on stdout")
  .action(
    async (repoPath: string, options: { from?: string; to?: string; json?: boolean }) => {
      if (!options.from || !options.to) {
        process.stderr.write("gendocs diff requires --from <sha> and --to <sha>\n");
        process.exit(1);
        return;
      }
      process.exit(
        await commandDiff(repoPath, {
          from: options.from,
          to: options.to,
          jsonOutput: options.json,
        }),
      );
    },
  );

cli
  .command("validate [repoPath]", "Validate gendocs.config.json")
  .option("--config <path>", "Path to gendocs.config.json")
  .action(async (repoPath: string | undefined, options: { config?: string }) => {
    process.exit(
      await commandConfigValidate(repoPath ?? process.cwd(), { config: options.config }),
    );
  });

cli.help();
cli.version("0.0.0");
cli.parse();
