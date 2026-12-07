// `baseline update` and `baseline prune` (SPEC.md Section 11.8): the file of accepted findings.
// Both review the whole project with the static rules and never apply a baseline to themselves.
// update records every current finding. prune drops entries the review no longer reports and
// leaves new findings out, so the next review still fails on them.
import path from 'node:path';
import { BaselineError, DEFAULT_BASELINE, entriesFrom, readBaseline, writeBaseline, type BaselineEntry } from '../baseline.js';
import { shownPath } from '../util/paths.js';
import { parse, UsageError, type OptionName } from './args.js';
import { runFromFlags } from './review.js';

export const BASELINE_USAGE = `Usage: qa-core-review baseline update [flags]
       qa-core-review baseline prune [flags]

Records the findings a project has today, so that a review fails only when a finding is new.
A review uses ${DEFAULT_BASELINE} in the project root by itself when it exists. Commit it.

  update   Review every test file and replace the file with all the findings, static rules only.
  prune    Review every test file and remove the entries it no longer reports. New findings
           are not added.

Both also write report.json, the same way review does, and exit 0 when the file was written.
update creates a missing file. prune needs the file to exist.

Flags:
  --baseline <file>     The baseline file. Default: ${DEFAULT_BASELINE} in the root.
  --root <dir>          Project root. Default: the current folder.
  --config <file>       Config file. Default: found from the root upward.
  --output <dir>        Folder for report.json. Default: .qa-core/review
  --help, -h            Print this help.

Paths, --diff, --staged, --rules, --disable, --language, --framework and --llm are not taken:
the file must hold the findings of the whole project, or the next review would fail on the rest.
`;

const ALLOWED = ['help', 'root', 'config', 'output', 'baseline'] as const;
/** Flags of review that would record only part of the project, or the findings of an LLM. */
const REFUSED = ['diff', 'staged', 'rules', 'disable', 'language', 'framework', 'llm', 'llm-model', 'yes-send-code'] as const satisfies readonly OptionName[];

/** The baseline command. `argv` is everything after the word "baseline". */
export async function baseline(argv: string[]): Promise<number> {
  const { values, positionals } = parse(argv, [...ALLOWED, ...REFUSED]);
  if (values.help) {
    process.stdout.write(BASELINE_USAGE);
    return 0;
  }
  const action = positionals[0];
  if (action !== 'update' && action !== 'prune') {
    throw new UsageError(`baseline needs update or prune${action === undefined ? '' : `, not "${action}"`}`);
  }
  if (positionals.length > 1) throw new UsageError(`baseline ${action} reviews the whole project and takes no paths (got "${positionals[1]}")`);
  const refused = REFUSED.find((name) => values[name] !== undefined);
  if (refused !== undefined) {
    const why = refused.startsWith('llm') || refused === 'yes-send-code' ? 'records static findings only' : 'records the findings of the whole project';
    throw new UsageError(`baseline ${action} ${why}, so it does not take --${refused}`);
  }

  const root = path.resolve(typeof values.root === 'string' ? values.root : '.');
  const given = typeof values.baseline === 'string' ? values.baseline.replaceAll('\\', '/') : DEFAULT_BASELINE;
  const absolute = path.resolve(root, given);
  const shown = shownPath(root, absolute);

  // prune checks the file before the review, so a missing file does not cost a review.
  let existing: BaselineEntry[] = [];
  if (action === 'prune') {
    try {
      existing = readBaseline(absolute).findings;
    } catch (error) {
      if (error instanceof BaselineError) throw new UsageError(`${error.message.replaceAll(absolute, shown)}.`);
      throw error;
    }
  }

  // The config may turn LLM mode on. A baseline is static findings only, and never applies itself.
  const { report } = await runFromFlags({ root, ...pick(values, ['config', 'output']), llm: 'off', 'no-baseline': true }, []);
  const current = entriesFrom(report);

  if (action === 'update') {
    writeBaseline(absolute, { version: 1, findings: current });
    process.stdout.write(`Recorded ${current.length} ${current.length === 1 ? 'finding' : 'findings'} in ${shown}.\n`);
    return 0;
  }

  const live = new Set(current.map((entry) => entry.id));
  const kept = existing.filter((entry) => live.has(entry.id));
  writeBaseline(absolute, { version: 1, findings: kept });
  const removed = existing.length - kept.length;
  process.stdout.write(`Removed ${removed} ${removed === 1 ? 'finding' : 'findings'} that ${removed === 1 ? 'is' : 'are'} no longer reported. ${kept.length} remain in ${shown}.\n`);
  return 0;
}

function pick(values: Partial<Record<OptionName, string | boolean>>, names: readonly OptionName[]): Partial<Record<OptionName, string | boolean>> {
  return Object.fromEntries(names.filter((name) => values[name] !== undefined).map((name) => [name, values[name]!]));
}
