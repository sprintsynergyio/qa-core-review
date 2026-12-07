// The `ui` command (SPEC.md Sections 11 and 13.1): run the review, then serve the local review
// page until the reviewer clicks Finish, presses Ctrl+C, or two hours pass with no request.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { toLf } from '../parse/positions.js';
import { emptyDiffNote, formatSummary } from '../report/pretty.js';
import type { ResolvedConfig } from '../config/types.js';
import { toolCommand } from '../integrations/claude.js';
import type { Report } from '../rules/types.js';
import { startUiServer, type FinishResult, type UiServer } from '../ui/server.js';
import { parse, UsageError } from './args.js';
import { REVIEW_FLAGS, runFromFlags } from './review.js';

export const UI_USAGE = `Usage: qa-core-review ui [paths...] [flags]

Reviews the test files like "review", then opens a page in your browser where you approve or
reject each test, dismiss findings and leave comments. The page is served from this machine
only (127.0.0.1) and loads nothing from the internet. Decisions are saved in session.json
next to the report, so a refresh or a new run keeps them.

Flags:
  --port <n>            Port for the page. Default: a free port chosen by the system.
  --no-open             Do not open a browser. The address is printed in both cases.
  --gate                Wait for Finish, then print the feedback prompt to stdout and exit 0 when the
                        review is approved or 1 when changes are requested. Everything else goes to
                        stderr, so stdout is only the prompt. Closing the page before Finish exits 1.
                        While it waits, the address of the page is also in gate-url.txt next to the
                        report, for when no browser opens. The file is removed when the page closes.
  Every flag of "review" that chooses what is reviewed and where the report goes also works here:
  --diff, --staged, --rules, --disable, --language, --framework, --format, --output, --dump-model,
  --llm, --llm-model, --yes-send-code, --baseline, --no-baseline, --root, --config.
  See: qa-core-review review --help
  --help, -h            Print this help.

The page closes when you click Finish, when you press Ctrl+C here, or after 2 hours with no request.
Finish saves the feedback prompt for the coding agent in feedback.md next to the report.
`;

const FLAGS = [...REVIEW_FLAGS, 'port', 'no-open', 'gate'] as const;
/** A file larger than this is not sent to the page. */
const MAX_SOURCE_BYTES = 1024 * 1024;

/** The command that opens a URL in the default browser, as a program and its arguments. Null when the system is not known. */
export function browserCommand(platform: NodeJS.Platform, url: string): { command: string; args: string[] } | null {
  if (platform === 'darwin') return { command: 'open', args: [url] };
  // `start` takes its first quoted argument as a window title, so an empty one comes first.
  if (platform === 'win32') return { command: 'cmd', args: ['/c', 'start', '""', url] };
  return platform === 'linux' || platform.endsWith('bsd') ? { command: 'xdg-open', args: [url] } : null;
}

/** Opens the browser and does not wait for it. A system with no browser to open is no error: the address is printed too. */
function openBrowser(url: string): void {
  const opener = browserCommand(process.platform, url);
  if (!opener) return;
  const child = spawn(opener.command, opener.args, { shell: false, stdio: 'ignore', detached: true, windowsHide: true, windowsVerbatimArguments: process.platform === 'win32' });
  child.on('error', () => {});
  child.unref();
}

/** The text of each file of the report, with the line ends the report counted with. */
export function readSources(root: string, report: Report): Record<string, string> {
  const sources: Record<string, string> = {};
  for (const file of new Set([...report.files.map((entry) => entry.file), ...report.findings.map((finding) => finding.location.file)])) {
    const absolute = path.resolve(root, file);
    // A path of the report is inside the root. Anything else is not read.
    if (path.relative(root, absolute).startsWith('..') || path.isAbsolute(path.relative(root, absolute))) continue;
    try {
      if (fs.statSync(absolute).size <= MAX_SOURCE_BYTES) sources[file] = toLf(fs.readFileSync(absolute, 'utf8'));
    } catch {
      // A file that is gone since the review is shown with no source.
    }
  }
  return sources;
}

export interface ServeOptions {
  root: string;
  config: ResolvedConfig;
  report: Report;
  /** The folder of the report: `session.json` and `feedback.md` go here. */
  outputDir: string;
  /** How a path is shown to the user: relative to the root, with `/`. */
  shown: (file: string) => string;
  /** Default: `ui.port` of the config. */
  port?: number;
  /** Default: `ui.open` of the config. */
  open?: boolean;
  /** Where the address and the status lines go. */
  log: (text: string) => void;
  /**
   * Gate mode (the Stop hook and `ui --gate`): the address is also written to `gate-url.txt` in
   * the output folder while the page is open, because the agent that runs the gate hides what it
   * prints until it is done. The file is removed when the page finishes or closes.
   */
  gate?: boolean;
}

/** The file that holds the address of the review page, with its token, while a gate waits. */
export const GATE_URL_FILE = 'gate-url.txt';

/**
 * Writes the address to the gate file, readable by the owner only where the system has file modes.
 * Returns a function that removes the file, or null when it could not be written.
 */
function writeGateUrl(file: string, url: string): (() => void) | null {
  try {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    // A file left by a run that was killed is removed first, so the new one is created with mode 0600.
    fs.rmSync(file, { force: true });
    fs.writeFileSync(file, `${url}\n`, { mode: 0o600, flag: 'wx' });
  } catch {
    return null;
  }
  return () => {
    try {
      fs.rmSync(file, { force: true });
    } catch {
      // Gone already, or the folder is no longer writable: nothing more to do.
    }
  };
}

/**
 * Serves the review page for a report and waits until the reviewer clicks Finish (the result),
 * presses Ctrl+C, or the page is left alone for 2 hours (null). Used by `ui`, `ui --gate` and the
 * Claude Code Stop hook with `claude.stopGate: "ui"`.
 */
export async function serveReview(options: ServeOptions): Promise<FinishResult | null> {
  const { root, config, report, outputDir, shown, log } = options;
  const port = options.port ?? config.ui.port;
  let server: UiServer;
  try {
    server = await startUiServer({
      report, sources: readSources(root, report), sessionFile: path.join(outputDir, 'session.json'), port,
      command: toolCommand(root).prefix, feedback: { outputDir, shown },
    });
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    if (code === 'EADDRINUSE' || code === 'EACCES') throw new UsageError(`cannot use port ${port} for the review page (${code}). Leave --port out to get a free one`);
    throw error;
  }
  // Ctrl+C is listened for before the address is printed, so whoever reads the address can stop the page at once.
  const stop = (): void => void server.close();
  process.once('SIGINT', stop);
  process.once('SIGTERM', stop);
  const urlFile = path.join(outputDir, GATE_URL_FILE);
  const removeUrlFile = options.gate === true ? writeGateUrl(urlFile, server.url) : null;
  // Also when the process ends some other way, so the token does not stay on disk.
  if (removeUrlFile) process.once('exit', removeUrlFile);
  const where = removeUrlFile ? ` If no browser opens, open the address in ${shown(urlFile)}.` : '';
  log(`Review page: ${server.url}\nDecide on each test there, then click Finish. Press Ctrl+C to stop.${where}\n`);
  if (options.gate === true && !removeUrlFile) log(`Could not write ${shown(urlFile)}, so the address above is the only place to find the page.\n`);
  if (options.open ?? config.ui.open) openBrowser(server.url);
  try {
    return await server.finished;
  } finally {
    process.removeListener('SIGINT', stop);
    process.removeListener('SIGTERM', stop);
    await server.close();
    if (removeUrlFile) {
      removeUrlFile();
      process.removeListener('exit', removeUrlFile);
    }
  }
}

export async function ui(argv: string[]): Promise<number> {
  const { values, positionals } = parse(argv, FLAGS);
  if (values.help) {
    process.stdout.write(UI_USAGE);
    return 0;
  }
  if (values.stdout !== undefined) throw new UsageError('--stdout does not go with ui: the review page shows the report');
  const port = values.port === undefined ? undefined : Number(values.port);
  if (port !== undefined && (!Number.isInteger(port) || port < 0 || port > 65535 || values.port === '')) throw new UsageError(`--port must be a whole number from 0 to 65535, not "${String(values.port)}"`);
  const gate = values.gate === true;
  // With --gate, stdout is kept for the feedback prompt alone.
  const log = (text: string): void => void (gate ? process.stderr : process.stdout).write(text);

  const { root, config, report, outputDir, written, shown } = await runFromFlags(values, positionals);
  log(`${formatSummary(report)}\nReports: ${written.join(', ')}\n`);
  if (report.files.length === 0 && report.findings.length === 0) {
    const empty = emptyDiffNote(report);
    log(`Nothing to review, so the review page was not opened.${empty === null ? '' : ` ${empty}`}\n`);
    return 0;
  }

  const result = await serveReview({ root, config, report, outputDir, shown, ...(port === undefined ? {} : { port }), ...(values['no-open'] === true ? { open: false } : {}), gate, log });
  const saved = `Decisions are saved in ${shown(path.join(outputDir, 'session.json'))}`;
  if (!result) {
    log(`The review page was closed before Finish.${gate ? ' The gate did not pass.' : ''} ${saved}\n`);
    return gate ? 1 : 0;
  }
  log(`Review finished: ${result.outcome === 'approved' ? 'approved' : 'changes requested'}. ${saved}${result.path ? `. Feedback prompt: ${result.path}` : ''}\n`);
  if (!gate) return 0;
  process.stdout.write(result.prompt);
  return result.outcome === 'approved' ? 0 : 1;
}
