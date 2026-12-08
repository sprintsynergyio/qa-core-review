#!/usr/bin/env node
// Command line entry point (SPEC.md Section 11): `review` (the default command), `ui`, `detect`,
// `rules`, `explain`, `adapters`, `init`, `hook`, `comment`, `baseline`, --version and --help.
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { builtinProfiles } from './adapters/index.js';
import { OPTIONS, parse, UsageError } from './commands/args.js';
import { baseline } from './commands/baseline.js';
import { comment } from './commands/comment.js';
import { hook } from './commands/hook.js';
import { adapters, explain, rules } from './commands/info.js';
import { init } from './commands/init.js';
import { review } from './commands/review.js';
import { ui } from './commands/ui.js';
import { ConfigError, loadConfig } from './config/load.js';
import { buildDetectReport, formatDetectPretty } from './detect/report.js';
import { discover, readSourceFile } from './discover/files.js';
import { VERSION } from './version.js';

const HELP_HINT = 'Run qa-core-review --help';
/** Commands whose usage errors point to their own help. */
const OWN_HELP = new Set(['baseline']);
let helpHint = HELP_HINT;
const ISSUES_URL = 'https://github.com/sprintsynergyio/qa-core-review/issues';

const USAGE = `qa-core-review ${VERSION}
Review AI-written tests before merge, in any language.

Usage:
  qa-core-review review [paths...] [flags]   Review test files. This is the default command:
  qa-core-review [paths...] [flags]          the word "review" can be left out.
  qa-core-review ui [paths...] [flags]       Review, then open the local page to approve or reject each test.
  qa-core-review detect [flags]              Show the detected projects, frameworks and test file counts.
  qa-core-review rules [--language <id>]     List the rules.
  qa-core-review explain <ruleId>            Describe one rule.
  qa-core-review adapters                    List the language adapters and what they read.
  qa-core-review init [flags]                Write a config file, a CI file, a pre-commit hook entry, or the Claude Code, Cursor or Codex setup.
  qa-core-review hook <name>                 Run an agent hook: claude-post-edit, claude-stop or cursor-stop (reads stdin).
  qa-core-review comment --report <file>     Post or update the review comment of a pull request (GitHub Actions).
  qa-core-review baseline update             Record the current findings in qa-core-review.baseline.json.
  qa-core-review baseline prune              Drop baseline entries the review no longer reports.
  qa-core-review --version | -v              Print the version.
  qa-core-review --help | -h                 Print this help. Also: qa-core-review <command> --help
`;

const COMMANDS: Readonly<Record<string, (argv: string[]) => number | Promise<number>>> = { review, ui, rules, explain, adapters, init, hook, comment, baseline };

const DETECT_USAGE = `Usage: qa-core-review detect [flags]

Shows what a review would cover: the projects found, their frameworks with the evidence for
each, and the number of test files per adapter. It reads files and runs nothing.

Flags:
  --format <pretty|json>   Output format. Default: pretty.
  --root <dir>             Project root. Default: the current folder.
  --config <file>          Config file. Default: found from the root upward.
  --help, -h               Print this help.
`;

/** Exit codes from SPEC.md Section 11.3. */
const EXIT_OK = 0;
const EXIT_USAGE = 2;
const EXIT_INTERNAL = 3;

function detect(argv: string[]): number {
  const { values, positionals } = parse(argv, ['help', 'format', 'root', 'config']);
  if (values.help) {
    process.stdout.write(DETECT_USAGE);
    return EXIT_OK;
  }
  if (positionals.length > 1) throw new UsageError(`detect takes no paths (got "${positionals[1]}"). Use --root <dir>`);
  const format = (values.format as string | undefined) ?? 'pretty';
  if (format !== 'pretty' && format !== 'json') throw new UsageError(`--format must be pretty or json for detect, not "${format}"`);
  const root = path.resolve((values.root as string | undefined) ?? '.');
  if (!fs.existsSync(root) || !fs.statSync(root).isDirectory()) throw new UsageError(`--root is not a folder: ${values.root as string}`);

  const loaded = loadConfig({ root, ...(values.config ? { configPath: values.config as string } : {}) });
  for (const warning of loaded.warnings) process.stderr.write(`qa-core-review: warning: ${warning}\n`);
  const shownConfig = loaded.file === null ? null : path.relative(root, loaded.file).split(path.sep).join('/');
  const found = discover(root, loaded.config);
  // A file that its adapter turns down by its content, such as a JSON data file next to a Postman collection, is not a test file.
  found.files = found.files.filter((file) => {
    const check = builtinProfiles.find((profile) => profile.id === file.adapterId)?.acceptsFile;
    const source = check ? readSourceFile(root, file) : null;
    return !check || (source !== null && check(source));
  });
  const report = buildDetectReport(found, shownConfig);
  process.stdout.write(format === 'json' ? `${JSON.stringify(report, null, 2)}\n` : formatDetectPretty(report));
  return EXIT_OK;
}

async function main(argv: string[]): Promise<number> {
  // A first, lenient pass only to find the command word among the flags.
  const first = parseArgs({ args: argv, options: OPTIONS, allowPositionals: true, strict: false, tokens: true });
  const word = first.tokens.find((token) => token.kind === 'positional');
  const command = word?.kind === 'positional' ? word.value : undefined;
  if (command === 'detect') return detect(argv);
  const run = command === undefined ? undefined : COMMANDS[command];
  if (run && Object.hasOwn(COMMANDS, command!)) {
    if (OWN_HELP.has(command!)) helpHint = `Run qa-core-review ${command!} --help`;
    return run(argv.filter((_, index) => index !== word!.index));
  }

  // No command word: --version, --help, or a review of the given paths.
  if (first.values.version || (first.values.help && command === undefined)) {
    const { values } = parse(argv, ['version', 'help']);
    process.stdout.write(values.version ? `${VERSION}\n` : USAGE);
    return EXIT_OK;
  }
  return review(argv);
}

// A promise chain instead of a top-level await, so the standalone binary can bundle this file as CommonJS.
main(process.argv.slice(2)).then((code) => {
  process.exitCode = code;
}, (error: unknown) => {
  if (error instanceof UsageError) {
    process.stderr.write(`qa-core-review: ${error.message}\n${helpHint}\n`);
    process.exitCode = EXIT_USAGE;
  } else if (error instanceof ConfigError) {
    process.stderr.write(`qa-core-review: ${error.message}\n`);
    process.exitCode = EXIT_USAGE;
  } else {
    const detail = process.env.QA_CORE_REVIEW_DEBUG === '1' && error instanceof Error ? `\n${error.stack}` : '';
    process.stderr.write(`Internal error, please open an issue at ${ISSUES_URL}${detail}\n`);
    process.exitCode = EXIT_INTERNAL;
  }
});
