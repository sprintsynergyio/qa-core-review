// `baseline update` and `baseline prune` (the --baseline file).
// update records every current finding. prune drops entries the review no longer reports
// and leaves new findings out, so the next review still fails on them.
import path from 'node:path';
import { BaselineError, DEFAULT_BASELINE, entriesFrom, readBaseline, writeBaseline, type BaselineEntry } from '../baseline.js';
import { parse, UsageError } from './args.js';
import { REVIEW_FLAGS, runFromFlags } from './review.js';

export const BASELINE_USAGE = `Usage: qa-core-review baseline update [paths...] [flags]
       qa-core-review baseline prune [paths...] [flags]

Records findings so that "review --baseline <file>" fails only when a finding is new.
The default file is ${DEFAULT_BASELINE}, in the project root. Commit it.

  update   Replace the file with the findings of this review.
  prune    Remove entries this review no longer reports. New findings are not added.

Both commands also write report.json, the same way review does. They exit 0 when the
file was written. A missing file is created by update and is an error for prune.

Flags:
  --baseline <file>     The baseline file. Default: ${DEFAULT_BASELINE}
  --diff, --staged, --language, --framework, --rules, --disable, --root, --config, --output
                        Same as review. They choose which findings are recorded.
  --help, -h            Print this help.
`;

const posix = (value: string): string => value.split(path.sep).join('/');

/** The baseline command. `argv` is everything after the word "baseline". */
export async function baseline(argv: string[]): Promise<number> {
  const { values, positionals } = parse(argv, REVIEW_FLAGS);
  if (values.help) {
    process.stdout.write(BASELINE_USAGE);
    return 0;
  }
  const action = positionals[0];
  if (action !== 'update' && action !== 'prune') {
    throw new UsageError(`baseline needs update or prune${action === undefined ? '' : `, not "${action}"`}`);
  }
  const root = path.resolve(typeof values.root === 'string' ? values.root : '.');
  const given = typeof values.baseline === 'string' ? values.baseline : DEFAULT_BASELINE;
  const absolute = path.resolve(root, given);
  const relative = posix(path.relative(root, absolute));
  const shown = relative.startsWith('..') || path.isAbsolute(relative) ? posix(absolute) : relative;

  const reviewValues = { ...values };
  delete reviewValues.baseline;
  const { report } = await runFromFlags(reviewValues, positionals.slice(1));
  const current = entriesFrom(report);

  if (action === 'update') {
    writeBaseline(absolute, { version: 1, findings: current });
    process.stdout.write(`Recorded ${current.length} ${current.length === 1 ? 'finding' : 'findings'} in ${shown}.\n`);
    return 0;
  }

  let existing: BaselineEntry[];
  try {
    existing = readBaseline(absolute).findings;
  } catch (error) {
    if (error instanceof BaselineError) throw new UsageError(`${error.message.replaceAll(absolute, shown)}.`);
    throw error;
  }
  const live = new Set(current.map((entry) => entry.id));
  const kept = existing.filter((entry) => live.has(entry.id));
  writeBaseline(absolute, { version: 1, findings: kept });
  const removed = existing.length - kept.length;
  process.stdout.write(`Removed ${removed} ${removed === 1 ? 'finding' : 'findings'} that ${removed === 1 ? 'is' : 'are'} no longer reported. ${kept.length} remain in ${shown}.\n`);
  return 0;
}
