// The adapter registry: which language adapters exist, and which of them claim a file.
import { CAPABILITIES, LANGUAGE_IDS } from '../model/types.js';
import { dotnetAdapter } from './dotnet/adapter.js';
import { dotnetProfile } from './dotnet/detect.js';
import { genericAdapter } from './generic/adapter.js';
import { genericProfile } from './generic/languages.js';
import { gherkinAdapter } from './gherkin/adapter.js';
import { gherkinProfile } from './gherkin/detect.js';
import { goAdapter } from './go/adapter.js';
import { goProfile } from './go/detect.js';
import { javaAdapter } from './java/adapter.js';
import { javaProfile } from './java/detect.js';
import { jsAdapter } from './js/adapter.js';
import { jsProfile } from './js/detect.js';
import { pythonAdapter } from './python/adapter.js';
import { pythonProfile } from './python/detect.js';
import { phpAdapter } from './php/adapter.js';
import { phpProfile } from './php/detect.js';
import { postmanAdapter } from './postman/adapter.js';
import { postmanProfile } from './postman/detect.js';
import { robotAdapter } from './robot/adapter.js';
import { rubyAdapter } from './ruby/adapter.js';
import { rubyProfile } from './ruby/detect.js';
import { robotProfile } from './robot/detect.js';
import { kotlinAdapter } from './kotlin/adapter.js';
import { kotlinProfile } from './kotlin/detect.js';
import { perfAdapter } from './perf/adapter.js';
import { perfProfile } from './perf/detect.js';
import type { AdapterProfile, LanguageAdapter } from './types.js';

const ID_PATTERN = /^[a-z][a-z0-9-]*$/;

/** Problems that would make an adapter unsafe to register. Empty when the adapter is fine. */
export function adapterProblems(adapter: LanguageAdapter): string[] {
  const problems: string[] = [];
  if (!ID_PATTERN.test(adapter.id)) problems.push(`id "${adapter.id}" must be lower case letters, digits and dashes`);
  if (![1, 2, 3].includes(adapter.tier)) problems.push(`tier ${String(adapter.tier)} must be 1, 2 or 3`);
  if (adapter.languages.length === 0) problems.push('languages must not be empty');
  for (const language of adapter.languages) {
    if (!(LANGUAGE_IDS as readonly string[]).includes(language)) problems.push(`unknown language "${language}"`);
  }
  for (const extension of adapter.extensions) {
    if (!extension.startsWith('.') || extension !== extension.toLowerCase()) {
      problems.push(`extension "${extension}" must start with a dot and be lower case`);
    }
  }
  const seen = new Set<string>();
  for (const capability of adapter.capabilities) {
    if (!(CAPABILITIES as readonly string[]).includes(capability)) problems.push(`unknown capability "${capability}"`);
    if (seen.has(capability)) problems.push(`capability "${capability}" is listed twice`);
    seen.add(capability);
  }
  return problems;
}

export class AdapterRegistry {
  readonly #byId = new Map<string, LanguageAdapter>();

  /** Adds an adapter. Throws when the adapter is invalid or its id is taken. */
  register(adapter: LanguageAdapter): void {
    const problems = adapterProblems(adapter);
    if (this.#byId.has(adapter.id)) problems.push(`an adapter with id "${adapter.id}" is already registered`);
    if (problems.length > 0) throw new Error(`Cannot register adapter "${adapter.id}": ${problems.join('; ')}`);
    this.#byId.set(adapter.id, adapter);
  }

  get(id: string): LanguageAdapter | undefined {
    return this.#byId.get(id);
  }

  /** Every adapter, in the order they were registered. */
  list(): LanguageAdapter[] {
    return [...this.#byId.values()];
  }

  /**
   * The adapters whose extensions match the path, in registration order. The match is on the
   * end of the lower-cased path, so compound extensions such as `.postman_collection.json` work.
   * The generic adapter is in the list when it knows the extension. An empty list means no adapter does.
   */
  forPath(filePath: string): LanguageAdapter[] {
    const lower = filePath.toLowerCase();
    return this.list().filter((adapter) => adapter.extensions.some((extension) => lower.endsWith(extension)));
  }
}

/**
 * The detection half of every adapter that ships with the tool: enough to find projects and
 * test files. Generic comes last, so it only gets the files no other adapter claims.
 */
export const builtinProfiles: AdapterProfile[] = [jsProfile, pythonProfile, javaProfile, robotProfile, goProfile, rubyProfile, dotnetProfile, phpProfile, kotlinProfile, gherkinProfile, postmanProfile, perfProfile, genericProfile];

/** The full adapters that ship with the tool. Generic comes last, like its profile. */
export const builtinAdapters: LanguageAdapter[] = [jsAdapter, pythonAdapter, javaAdapter, robotAdapter, goAdapter, rubyAdapter, dotnetAdapter, phpAdapter, kotlinAdapter, gherkinAdapter, postmanAdapter, perfAdapter, genericAdapter];

export function createRegistry(adapters: LanguageAdapter[] = builtinAdapters): AdapterRegistry {
  const registry = new AdapterRegistry();
  for (const adapter of adapters) registry.register(adapter);
  return registry;
}
