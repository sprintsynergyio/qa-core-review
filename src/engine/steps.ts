// Step definitions for the files of an adapter that links steps, Gherkin (SPEC.md Section 9.4).
// The step definitions of a feature file are those of its project: every file under the
// project's folder that the adapter of its language reads as Cucumber step code, whether or not
// the review covers that file. Those files are parsed here; what each step checks is read later,
// once the helper index of their own project is known.
import type { AdapterRegistry } from '../adapters/index.js';
import type { AdapterContext, DetectedProject, ParsedFile } from '../adapters/types.js';
import { isUnder, nearestProject, ROOT_DIR } from '../detect/projects.js';
import { readSourceFile, type DiscoveredFile } from '../discover/files.js';

export interface Loaded { found: DiscoveredFile; parsed: ParsedFile }

/** How many source files of one project are looked at for step code, at most. Past that, its step definitions are not read at all. */
export const STEP_FILE_LIMIT = 5000;

export interface StepSources {
  /** Step code files that are not among the reviewed files. They feed the helper index and are not reviewed. */
  extra: Loaded[];
  /** For each project folder of a linking file: the files of step code under it, or null when the folder has too many files to look at. */
  byScope: Map<string, Loaded[] | null>;
}

/** The folder whose step definitions a linking file uses: that of its own project. */
export const scopeOf = (entry: Loaded): string => entry.found.project?.dir ?? ROOT_DIR;

export async function findStepSources(root: string, loaded: readonly Loaded[], listed: readonly string[], projects: readonly DetectedProject[],
  registry: AdapterRegistry, ctx: AdapterContext): Promise<StepSources> {
  const result: StepSources = { extra: [], byScope: new Map() };
  const scopes = new Set(loaded.filter(({ found }) => registry.get(found.adapterId)?.linksSteps).map(scopeOf));
  if (scopes.size === 0) return result;
  const known = new Map(loaded.map((entry) => [entry.found.path, entry]));
  const read = new Map<string, Loaded | null>();
  const code = listed.filter((file) => registry.forPath(file).some((adapter) => adapter.stepDefinitions));
  for (const scope of scopes) {
    const sources: Loaded[] = [];
    const candidates = code.filter((candidate) => isUnder(candidate, scope));
    // Some of the steps would be missed, and their steps reported as undefined: better to read none.
    if (candidates.length > STEP_FILE_LIMIT) {
      result.byScope.set(scope, null);
      continue;
    }
    for (const file of candidates) {
      if (!read.has(file)) read.set(file, await stepSource(root, file, known, projects, registry, ctx, result.extra));
      const source = read.get(file);
      if (source) sources.push(source);
    }
    result.byScope.set(scope, sources);
  }
  return result;
}

/** The file as a source of step code, or null when its adapter reads no step code or the file has none. */
async function stepSource(root: string, file: string, known: ReadonlyMap<string, Loaded>, projects: readonly DetectedProject[],
  registry: AdapterRegistry, ctx: AdapterContext, extra: Loaded[]): Promise<Loaded | null> {
  const adapter = registry.forPath(file).find((candidate) => candidate.stepDefinitions && candidate.mayHoldSteps);
  if (!adapter) return null;
  const reviewed = known.get(file);
  if (reviewed) return reviewed.found.adapterId === adapter.id && adapter.mayHoldSteps!(reviewed.parsed.file.text, file) ? reviewed : null;
  const found: DiscoveredFile = { path: file, adapterId: adapter.id, language: adapter.languageOf(file), languageHint: null, project: nearestProject(projects, adapter.id, file) };
  const source = readSourceFile(root, found);
  if (!source || !adapter.mayHoldSteps!(source.text, file)) return null;
  try {
    const entry = { found, parsed: await adapter.parse(source, ctx) };
    extra.push(entry);
    return entry;
  } catch {
    // A file that cannot be parsed brings no step definitions.
    return null;
  }
}
