import { promises as fs } from "node:fs";
import path from "node:path";

import type { DocLanguage } from "@gendocs/core";

/**
 * Detect the natural language of a repo from its README.
 *
 * Heuristic, no LLM call: tokenize the README, count occurrences of common
 * stop words for each candidate language, and return the highest scorer.
 * Falls back to `en` when there is no usable README or the counts tie.
 *
 * Detection runs once when a repo is first onboarded — the result is
 * persisted on the repo row so subsequent runs skip this step.
 */
export async function detectRepoLanguage(repoPath: string): Promise<DocLanguage> {
  const readme = await readReadme(repoPath);
  if (!readme) return "en";

  const tokens = tokenize(readme);
  if (tokens.length < 30) return "en";

  const scores: Record<Exclude<DocLanguage, "auto">, number> = {
    en: countMatches(tokens, EN_STOPWORDS),
    es: countMatches(tokens, ES_STOPWORDS),
    pt: countMatches(tokens, PT_STOPWORDS),
  };

  let best: Exclude<DocLanguage, "auto"> = "en";
  let bestScore = scores.en;
  for (const [lang, score] of Object.entries(scores) as [Exclude<DocLanguage, "auto">, number][]) {
    if (score > bestScore) {
      best = lang;
      bestScore = score;
    }
  }
  return best;
}

const README_CANDIDATES = [
  "README.md",
  "readme.md",
  "README.MD",
  "Readme.md",
  "README",
  "README.txt",
];

async function readReadme(repoPath: string): Promise<string | null> {
  for (const name of README_CANDIDATES) {
    try {
      const raw = await fs.readFile(path.join(repoPath, name), "utf8");
      return raw;
    } catch {
      // try next
    }
  }
  return null;
}

function tokenize(text: string): string[] {
  // Strip code fences (often English even in non-English READMEs).
  const noCode = text.replace(/```[\s\S]*?```/g, " ").replace(/`[^`]*`/g, " ");
  return noCode
    .toLowerCase()
    .split(/[^a-záéíóúñçãõ]+/i)
    .filter((w) => w.length >= 2);
}

function countMatches(tokens: string[], dict: Set<string>): number {
  let n = 0;
  for (const t of tokens) if (dict.has(t)) n++;
  return n;
}

const EN_STOPWORDS = new Set([
  "the",
  "and",
  "for",
  "with",
  "this",
  "that",
  "from",
  "are",
  "was",
  "have",
  "has",
  "you",
  "your",
  "will",
  "can",
  "all",
  "use",
  "using",
  "how",
  "what",
  "when",
  "where",
  "which",
  "into",
  "out",
  "more",
  "than",
  "then",
  "also",
  "but",
  "not",
  "any",
  "some",
  "each",
  "should",
]);

const ES_STOPWORDS = new Set([
  "el",
  "la",
  "los",
  "las",
  "un",
  "una",
  "unos",
  "unas",
  "de",
  "del",
  "y",
  "que",
  "en",
  "con",
  "por",
  "para",
  "su",
  "sus",
  "es",
  "son",
  "está",
  "están",
  "este",
  "esta",
  "estos",
  "estas",
  "como",
  "más",
  "pero",
  "muy",
  "también",
  "cuando",
  "donde",
  "porque",
  "puede",
  "debe",
  "tiene",
  "hace",
  "usar",
  "uso",
]);

const PT_STOPWORDS = new Set([
  "o",
  "a",
  "os",
  "as",
  "um",
  "uma",
  "uns",
  "umas",
  "de",
  "do",
  "da",
  "dos",
  "das",
  "no",
  "na",
  "nos",
  "nas",
  "e",
  "que",
  "com",
  "para",
  "por",
  "seu",
  "sua",
  "é",
  "são",
  "está",
  "estão",
  "este",
  "esta",
  "estes",
  "estas",
  "como",
  "mais",
  "mas",
  "muito",
  "também",
  "quando",
  "onde",
  "porque",
  "pode",
  "deve",
  "tem",
  "faz",
  "usar",
  "uso",
  "não",
]);
