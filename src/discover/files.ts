// File discovery: which files will be reviewed, by which adapter, in which project
// (SPEC.md Sections 7.1 and 7.4).
import fs from 'node:fs';
import path from 'node:path';
import { builtinProfiles } from '../adapters/index.js';
import { languageHintFor } from '../adapters/generic/languages.js';
import type { AdapterProfile, DetectedProject, SourceFile } from '../adapters/types.js';
import { DEFAULT_EXCLUDE } from '../config/defaults.js';
import type { ResolvedConfig } from '../config/types.js';
import { applyOverrides, detectProjects, isUnder, nearestOverride, nearestProject } from '../detect/projects.js';
import type { LanguageId } from '../model/types.js';
import { toLf } from '../parse/positions.js';
import { gitListFiles } from '../util/git.js';
import { createGlobMatcher, matchGlob } from '../util/glob.js';

export interface FileList {
  /** Root-relative paths with '/' separators, sorted. */
  files: string[];
  /** 'git': tracked and untracked files that are not ignored. 'walk': a directory walk. */
  source: 'git' | 'walk';
}

/** Every file under `dir`, skipping the default excludes and `.git`. Links are not followed. */
function walk(root: string): string[] {
  const excluded = createGlobMatcher(DEFAULT_EXCLUDE);
  const files: string[] = [];
  const visit = (dir: string, prefix: string): void => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const rel = prefix + entry.name;
      if (entry.isDirectory()) {
        // Ask about a file inside the folder, so `**/node_modules/**` prunes the whole folder.
        if (entry.name !== '.git' && !excluded(`${rel}/x`)) visit(path.join(dir, entry.name), `${rel}/`);
      } else if (entry.isFile() && !excluded(rel)) {
        files.push(rel);
      }
    }
  };
  visit(root, '');
  return files;
}

/**
 * The files under the root. Inside a git repo this is what git lists (so ignored files are left
 * out). Elsewhere, or with `git: false`, it is a directory walk with the default excludes.
 */
export function listFiles(root: string, options: { git?: boolean } = {}): FileList {
  const fromGit = options.git === false ? null : gitListFiles(root);
  const files = fromGit ?? walk(root);
  return { files: files.sort(), source: fromGit ? 'git' : 'walk' };
}

export interface DiscoveredFile {
  /** Root-relative, with '/' separators. */
  path: string;
  adapterId: string;
  language: LanguageId;
  /** For generic files: 'scala', 'rust', and so on. */
  languageHint: string | null;
  /** The nearest project of the file's adapter, after config overrides. Null when there is none. */
  project: DetectedProject | null;
}

export interface Discovery {
  root: string;
  fileSource: 'git' | 'walk';
  projects: DetectedProject[];
  /** Sorted by path. */
  files: DiscoveredFile[];
  /** Every file under the root that the config does not exclude, reviewed or not. Step definitions are looked up here. */
  listed: string[];
}

/** Larger files are not reviewed: they are generated or data, not tests someone reads. */
export const MAX_SOURCE_BYTES = 1_000_000;
/** How much of a file an adapter that claims files by their content gets to see. Imports come first. */
const HEAD_BYTES = 32 * 1024;

/** The start of a file as text, or '' when it cannot be read. */
function readHead(absPath: string): string {
  let fd: number | undefined;
  try {
    fd = fs.openSync(absPath, 'r');
    const buffer = Buffer.alloc(HEAD_BYTES);
    return buffer.toString('utf8', 0, fs.readSync(fd, buffer, 0, HEAD_BYTES, 0));
  } catch {
    return '';
  } finally {
    if (fd !== undefined) fs.closeSync(fd);
  }
}

/**
 * Reads a discovered file for its adapter: LF-normalized text, without a byte order mark.
 * Returns null when the file is larger than MAX_SOURCE_BYTES or cannot be read.
 */
export function readSourceFile(root: string, found: DiscoveredFile): SourceFile | null {
  const absPath = path.join(root, found.path);
  try {
    if (fs.statSync(absPath).size > MAX_SOURCE_BYTES) return null;
    return { path: found.path, absPath, text: toLf(fs.readFileSync(absPath, 'utf8')), language: found.language, project: found.project };
  } catch {
    return null;
  }
}

/** What to review when paths are given on the command line. All are root-relative, with '/' separators. */
export interface PathSelection {
  /** Named files. They are reviewed even when their name matches no include glob, as long as an adapter knows them. */
  files: string[];
  folders: string[];
  globs: string[];
}

export interface DiscoverOptions {
  profiles?: readonly AdapterProfile[];
  /** Pass false to skip git and walk the directory. */
  git?: boolean;
  /** Limit the review to these paths. Without it, every test file under the root is picked. */
  paths?: PathSelection;
}

/** Detects the projects under the root and picks the files to review. Reads files, runs nothing. */
export function discover(root: string, config: ResolvedConfig, options: DiscoverOptions = {}): Discovery {
  const profiles = options.profiles ?? builtinProfiles;
  const listed = listFiles(root, options);
  const excluded = createGlobMatcher(config.exclude);
  const all = listed.files.filter((file) => !excluded(file));
  const projects = applyOverrides(detectProjects(root, all, profiles), config.projects, profiles);

  const staticProfiles = profiles.filter((profile) => profile.id !== 'generic');
  const generic = profiles.find((profile) => profile.id === 'generic') ?? null;
  // `include` in the config replaces the default include globs of every adapter.
  const configInclude = config.include ? createGlobMatcher(config.include) : null;
  const included = new Map(profiles.map((profile) => [profile.id, configInclude ?? createGlobMatcher(profile.defaultInclude)]));
  const adapterExcluded = new Map(profiles.map((profile) => [profile.id, createGlobMatcher(profile.defaultExclude)]));
  const wanted = (language: LanguageId): boolean => config.languages === 'auto' || config.languages.includes(language);
  const { paths } = options;
  const inGlobs = createGlobMatcher(paths?.globs ?? []);

  const files: DiscoveredFile[] = [];
  for (const file of all) {
    const lower = file.toLowerCase();
    const override = nearestOverride(config.projects, file);
    if (override?.exclude && createGlobMatcher(override.exclude)(file)) continue;
    const named = paths?.files.includes(file) ?? false;
    if (paths && !named && !inGlobs(file) && !paths.folders.some((folder) => isUnder(file, folder))) continue;
    const extra = named || (override?.include ? createGlobMatcher(override.include)(file) : false);

    const claimed = staticProfiles.filter((profile) => profile.extensions.some((extension) => lower.endsWith(extension)));
    if (claimed.length > 0) {
      // A `projects` entry with a language limits its folder to that language. An adapter that claims files by their
      // content (k6 scripts among .js files) is asked first, about the files its globs match, and passes the others on.
      let head: string | null = null;
      const byContent = (candidate: AdapterProfile): boolean => {
        if (adapterExcluded.get(candidate.id)!(file) || !(included.get(candidate.id)!(file) || extra)) return false;
        head ??= readHead(path.join(root, file));
        return candidate.claimsFile!(file, head);
      };
      const profile = [...claimed.filter((candidate) => candidate.claimsFile), ...claimed.filter((candidate) => !candidate.claimsFile)]
        .find((candidate) => (!override?.language || candidate.languages.includes(override.language)) && (!candidate.claimsFile || byContent(candidate)));
      if (!profile || adapterExcluded.get(profile.id)!(file)) continue;
      if (included.get(profile.id)!(file) || extra) {
        const language = profile.languageOf(file);
        if (wanted(language)) files.push({ path: file, adapterId: profile.id, language, languageHint: null, project: nearestProject(projects, profile.id, file, language) });
        continue;
      }
      // Not a test file of that adapter (a Minitest `test/*_test.rb` next to RSpec, say): the
      // generic adapter may still list it below when its name looks like a test. A `generic`
      // config entry never takes a file whose extension a static adapter owns.
    }

    // No static adapter reads this file: a `generic` config entry, or a common test name.
    if (!generic || override?.language || !wanted('generic')) continue;
    const entry = claimed.length > 0 ? undefined : config.generic.find((candidate) => matchGlob(candidate.glob, file));
    const hint = entry ? entry.language : languageHintFor(file);
    if (entry || (hint !== null && (included.get(generic.id)!(file) || extra))) {
      files.push({ path: file, adapterId: generic.id, language: 'generic', languageHint: hint, project: null });
    }
  }

  return { root, fileSource: listed.source, projects, files, listed: all };
}
