import type { ChangeSet, DocProfile } from "@gendocs/core";

/**
 * Doc-depth filter applied after the planner produces an init ChangeSet.
 *
 * The planner (buildInitPlan) emits the overview as the first AffectedDoc
 * followed by one entry per top-level subtree. We collapse that list
 * progressively for cheaper profiles:
 *
 *  - minimal:  overview only (1 doc).
 *  - basic:    overview + the largest top-level subtree (≤2 docs).
 *  - standard: full plan (today's behavior, no filtering).
 *  - detailed: full plan. Future work: append architecture / ADR pages.
 *
 * A no-op for `standard` and `detailed` keeps the cheaper profiles isolated
 * to a single entry point so we can change the heuristic without touching
 * the planner.
 */
/**
 * Hard cap on docs generated in a single job, regardless of profile. Without
 * this a 500-file monorepo can fan out to ~50 LLM calls in one init and
 * blow past the user's monthly capacity in a single run. 30 covers virtually
 * every realistic repo while still bounding the worst case.
 */
const MAX_DOCS_PER_JOB = 30;

export function applyDocProfileToInitPlan(args: {
  changeSet: ChangeSet;
  docProfile: DocProfile;
}): ChangeSet {
  const { changeSet, docProfile } = args;

  // Standard/detailed: just enforce the global cap.
  if (docProfile === "standard" || docProfile === "detailed") {
    if (changeSet.affectedDocs.length <= MAX_DOCS_PER_JOB) return changeSet;
    return {
      ...changeSet,
      affectedDocs: changeSet.affectedDocs.slice(0, MAX_DOCS_PER_JOB),
    };
  }

  const docs = changeSet.affectedDocs;
  if (docs.length <= 1) return changeSet;

  if (docPathIsOverview(docs[0]?.docPath ?? "")) {
    if (docProfile === "minimal") {
      return { ...changeSet, affectedDocs: docs.slice(0, 1) };
    }
    // basic: overview + the next subtree (planner sorts by traversal order;
    // we keep the largest by trigger-file count so the kept doc is the
    // most informative).
    const overview = docs[0]!;
    const rest = docs.slice(1);
    const topRest = [...rest].sort((a, b) => b.triggerFiles.length - a.triggerFiles.length)[0];
    return {
      ...changeSet,
      affectedDocs: topRest ? [overview, topRest] : [overview],
    };
  }

  // No overview at the head — be conservative and just slice to N docs.
  const limit = docProfile === "minimal" ? 1 : 2;
  return { ...changeSet, affectedDocs: docs.slice(0, limit) };
}

/**
 * Update-time filter. We only touch overview-style docs on `minimal` and
 * `basic`; per-module docs are dropped. Detailed/standard pass through.
 */
export function applyDocProfileToUpdate(args: {
  changeSet: ChangeSet;
  docProfile: DocProfile;
  outputDir: string;
}): ChangeSet {
  const { changeSet, docProfile, outputDir } = args;
  if (docProfile === "standard" || docProfile === "detailed") return changeSet;

  const overviewPaths = overviewPathSet(outputDir);
  const filtered = changeSet.affectedDocs.filter(
    (d) => overviewPaths.has(d.docPath) || docPathIsOverview(d.docPath),
  );
  return { ...changeSet, affectedDocs: filtered };
}

function docPathIsOverview(docPath: string): boolean {
  // The init planner emits overview at `<output.dir>/index.md`. Be lenient
  // and match a few common overview filenames so a hand-edited frontmatter
  // map still gets re-rendered for minimal/basic profiles.
  const lower = docPath.toLowerCase();
  return (
    lower.endsWith("/index.md") ||
    lower.endsWith("/overview.md") ||
    lower.endsWith("/readme.md") ||
    lower === "index.md" ||
    lower === "readme.md"
  );
}

function overviewPathSet(outputDir: string): Set<string> {
  const dir = outputDir.replace(/\/+$/, "");
  return new Set([`${dir}/index.md`, `${dir}/overview.md`, `${dir}/readme.md`]);
}
