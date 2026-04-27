import { promises as fs } from "node:fs";
import path from "node:path";

import type { DocPatch, JobEvent, RepoIndex } from "@gendocs/core";

const STATE_DIR = ".gendocs";

export async function ensureStateDir(repoPath: string): Promise<string> {
  const dir = path.join(repoPath, STATE_DIR);
  await fs.mkdir(dir, { recursive: true });
  return dir;
}

export async function writeJson(filePath: string, value: unknown): Promise<void> {
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  await fs.writeFile(filePath, JSON.stringify(value, null, 2) + "\n", "utf8");
}

export async function persistIndex(repoPath: string, index: RepoIndex): Promise<string> {
  const dir = await ensureStateDir(repoPath);
  const filePath = path.join(dir, "index.json");
  await writeJson(filePath, index);
  return filePath;
}

export async function persistPatch(repoPath: string, patch: DocPatch): Promise<string> {
  const dir = await ensureStateDir(repoPath);
  const filePath = path.join(dir, "last-patch.json");
  await writeJson(filePath, patch);
  return filePath;
}

export async function persistEvents(repoPath: string, events: JobEvent[]): Promise<string> {
  const dir = await ensureStateDir(repoPath);
  const filePath = path.join(dir, "last-events.jsonl");
  const body = events.map((e) => JSON.stringify(e)).join("\n") + "\n";
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  await fs.writeFile(filePath, body, "utf8");
  return filePath;
}
