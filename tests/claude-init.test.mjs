// `init --claude` (SPEC.md Section 14.1 c, Milestone 19): the hooks merged into
// .claude/settings.json, the /qa-review command and the skill, run on dist/cli.js.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { parse } from 'yaml';
import { repoRoot } from './helpers/schema.mjs';

const cliPath = path.join(repoRoot, 'dist', 'cli.js');
const run = (args, cwd) => spawnSync(process.execPath, [cliPath, ...args], { cwd, encoding: 'utf8', windowsHide: true, shell: false });
const ok = (args, cwd) => {
  const result = run(args, cwd);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stderr, '');
  return result.stdout;
};
const read = (...parts) => fs.readFileSync(path.join(repoRoot, ...parts), 'utf8');
function tempDir(t, files = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'qcr-claude-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  for (const [file, text] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(dir, file)), { recursive: true });
    fs.writeFileSync(path.join(dir, file), text);
  }
  return dir;
}
const settingsOf = (dir) => fs.readFileSync(path.join(dir, '.claude', 'settings.json'), 'utf8');
const hooks = (prefix) => ({
  PostToolUse: [{ matcher: 'Write|Edit|MultiEdit', hooks: [{ type: 'command', command: `${prefix} hook claude-post-edit`, timeout: 30 }] }],
  Stop: [{ hooks: [{ type: 'command', command: `${prefix} hook claude-stop`, timeout: 120 }] }],
});
const BINARY_WHY = 'The hooks and the /qa-review command run `qa-core-review`: this project has no package.json with qa-core-review installed, so the qa-core-review binary on PATH is used.';
/** The /qa-review command as init writes it, with the command it detected. */
const commandFor = (prefix) => read('templates', 'claude', 'commands', 'qa-review.md').replaceAll('{{command}}', prefix);
const commandFile = (dir) => fs.readFileSync(path.join(dir, '.claude', 'commands', 'qa-review.md'), 'utf8');

test('the command template and the skill: the text of the spec, front matter with a name and a description that says when to use it', () => {
  const command = read('templates', 'claude', 'commands', 'qa-review.md');
  // The text of the spec, with {{command}} where init fills in the command it detected.
  assert.match(command, /^---\ndescription: Review the tests you just wrote with qa-core-review and fix what it finds\n---\n1\. Run `\{\{command\}\} --diff HEAD --stdout markdown`\.\n/);
  assert.doesNotMatch(command, /npx/);
  assert.equal(command.match(/`\{\{command\}\} /g).length, 3);
  // Step 4 says where the address of the page is when no browser opens.
  assert.match(command, /\n4\. If \$ARGUMENTS contains "ui", [^\n]*`\.qa-core\/review\/gate-url\.txt`[^\n]*`\{\{command\}\} ui --diff HEAD --gate`/);
  for (const step of ['2. Fix every error and warning', '3. If $ARGUMENTS contains "deep"', '4. If $ARGUMENTS contains "ui"', '5. Repeat step 1 until there are no errors']) assert.ok(command.includes(`\n${step}`), step);
  const skill = read('skill', 'SKILL.md');
  const front = parse(/^---\n([\s\S]*?)\n---\n/.exec(skill)[1]);
  assert.deepEqual(Object.keys(front), ['name', 'description']);
  assert.equal(front.name, 'qa-core-review');
  for (const trigger of ['after you write or edit tests', '"review my tests"', '"are these tests any good"']) assert.ok(front.description.includes(trigger), trigger);
  assert.match(skill, /\n## Core rules\n\n1\. Never delete a test/);
  assert.match(skill, /Never suppress a finding without a reason/);
  assert.match(skill, /The user decides/);
  assert.match(skill, /idioms of its own language and framework/);
  assert.match(skill, /\n## Workflow\n\n1\. /);
});

test('init --claude in an empty folder writes the settings, the command and the skill, and a second run changes nothing', (t) => {
  const dir = tempDir(t);
  assert.equal(ok(['init', '--claude'], dir), [
    BINARY_WHY,
    'Wrote .claude/settings.json',
    'Added the PostToolUse hook to .claude/settings.json: qa-core-review hook claude-post-edit',
    'Added the Stop hook to .claude/settings.json: qa-core-review hook claude-stop',
    'Wrote .claude/commands/qa-review.md',
    'Wrote .claude/skills/qa-core-review/SKILL.md',
    '',
  ].join('\n'));
  assert.equal(settingsOf(dir), `${JSON.stringify({ hooks: hooks('qa-core-review') }, null, 2)}\n`);
  assert.equal(commandFile(dir), commandFor('qa-core-review'));
  assert.equal(fs.readFileSync(path.join(dir, '.claude', 'skills', 'qa-core-review', 'SKILL.md'), 'utf8'), read('skill', 'SKILL.md'));
  // No config file: --claude alone sets up Claude Code only.
  assert.deepEqual(fs.readdirSync(dir), ['.claude']);

  const before = settingsOf(dir);
  assert.equal(ok(['init', '--claude', '--root', dir], repoRoot), [
    BINARY_WHY,
    '.claude/settings.json already runs the PostToolUse hook (claude-post-edit). Nothing to do.',
    '.claude/settings.json already runs the Stop hook (claude-stop). Nothing to do.',
    '.claude/commands/qa-review.md is already there and up to date. Nothing to do.',
    '.claude/skills/qa-core-review/SKILL.md is already there and up to date. Nothing to do.',
    '',
  ].join('\n'));
  assert.equal(settingsOf(dir), before);
});

test('init --claude keeps every setting and hook that is there, and adds only the missing hook', (t) => {
  const existing = {
    permissions: { allow: ['Bash(npm test)'] },
    model: 'sonnet',
    hooks: {
      PostToolUse: [{ matcher: 'Write|Edit', hooks: [{ type: 'command', command: 'npx prettier --write "$CLAUDE_FILE"' }] }],
      PreToolUse: [{ matcher: 'Bash', hooks: [{ type: 'command', command: './scripts/check-bash.sh' }] }],
      // The Stop hook is there already, run through npx: no second one is added.
      Stop: [{ hooks: [{ type: 'command', command: 'npx --no-install qa-core-review hook claude-stop', timeout: 3600 }] }],
    },
  };
  const dir = tempDir(t, { '.claude/settings.json': `${JSON.stringify(existing, null, 4)}\n` });
  assert.equal(ok(['init', '--claude'], dir).split('\n').slice(1, 3).join('\n'), [
    'Added the PostToolUse hook to .claude/settings.json: qa-core-review hook claude-post-edit',
    '.claude/settings.json already runs the Stop hook (claude-stop). Nothing to do.',
  ].join('\n'));
  const written = JSON.parse(settingsOf(dir));
  assert.deepEqual(written, {
    ...existing,
    hooks: { ...existing.hooks, PostToolUse: [...existing.hooks.PostToolUse, hooks('qa-core-review').PostToolUse[0]] },
  });
  // Written with a 2-space indent.
  assert.match(settingsOf(dir), /^\{\n {2}"permissions": \{\n {4}"allow": \[/);
  const second = settingsOf(dir);
  ok(['init', '--claude'], dir);
  assert.equal(settingsOf(dir), second);
});

test('init --claude picks npx --no-install when the project has qa-core-review, and the binary otherwise', (t) => {
  const cases = [
    [{ 'package.json': JSON.stringify({ devDependencies: { 'qa-core-review': '^0.1.0' } }) }, 'npx --no-install qa-core-review', 'package.json lists qa-core-review in devDependencies'],
    [{ 'package.json': JSON.stringify({ dependencies: { 'qa-core-review': '^0.1.0' } }) }, 'npx --no-install qa-core-review', 'package.json lists qa-core-review in dependencies'],
    [{ 'package.json': '{}', 'node_modules/qa-core-review/package.json': '{ "name": "qa-core-review" }' }, 'npx --no-install qa-core-review', 'qa-core-review is installed in node_modules'],
    [{ 'package.json': JSON.stringify({ devDependencies: { '@playwright/test': '^1.49.0' } }) }, 'qa-core-review', null],
    [{ 'package.json': 'not json' }, 'qa-core-review', null],
    [{ 'pyproject.toml': '[tool.pytest.ini_options]\n' }, 'qa-core-review', null],
  ];
  for (const [files, prefix, why] of cases) {
    const dir = tempDir(t, files);
    const out = ok(['init', '--claude'], dir);
    assert.equal(out.split('\n')[0], why === null ? BINARY_WHY : `The hooks and the /qa-review command run \`${prefix}\`: ${why}.`, JSON.stringify(files));
    assert.deepEqual(JSON.parse(settingsOf(dir)), { hooks: hooks(prefix) });
    // The /qa-review command runs the tool the same way as the hooks, in all three of its steps.
    const command = commandFile(dir);
    assert.equal(command, commandFor(prefix));
    for (const step of [`1. Run \`${prefix} --diff HEAD --stdout markdown\`.`, `run \`${prefix} --diff HEAD --llm claude-code\``, `run \`${prefix} ui --diff HEAD --gate\``]) assert.ok(command.includes(step), step);
    assert.equal(command.includes('npx'), prefix.startsWith('npx'));
    assert.doesNotMatch(command, /\{\{/);
  }
  // A project that switches from the binary to npx keeps its hooks: the same hook is not added twice.
  // The command file differs from the new one by the command only, so nobody edited it: it is replaced.
  const dir = tempDir(t);
  ok(['init', '--claude'], dir);
  fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({ devDependencies: { 'qa-core-review': '^0.1.0' } }));
  const switched = ok(['init', '--claude'], dir);
  assert.match(switched, /already runs the PostToolUse hook[^\n]*\n[^\n]*already runs the Stop hook/);
  assert.match(switched, /\nReplaced \.claude\/commands\/qa-review\.md, so it runs the tool the way this project has it\.\n\.claude\/skills\/qa-core-review\/SKILL\.md is already there and up to date\. Nothing to do\.\n$/);
  assert.deepEqual(JSON.parse(settingsOf(dir)), { hooks: hooks('qa-core-review') });
  assert.equal(commandFile(dir), commandFor('npx --no-install qa-core-review'));
  // And back: the npx version is this tool's own text too.
  fs.rmSync(path.join(dir, 'package.json'));
  assert.match(ok(['init', '--claude'], dir), /\nReplaced \.claude\/commands\/qa-review\.md, so it runs the tool the way this project has it\.\n/);
  assert.equal(commandFile(dir), commandFor('qa-core-review'));
  // A command file the user edited is kept, also when the command changes, until --force.
  fs.writeFileSync(path.join(dir, '.claude', 'commands', 'qa-review.md'), `${commandFor('npx --no-install qa-core-review')}6. Also run the unit tests.\n`);
  assert.match(ok(['init', '--claude'], dir), /\.claude\/commands\/qa-review\.md is already there and was changed, so it was kept\. Use --force to replace it\./);
  assert.match(commandFile(dir), /6\. Also run the unit tests\.\n$/);
  assert.match(ok(['init', '--claude', '--force'], dir), /\nReplaced \.claude\/commands\/qa-review\.md\n/);
  assert.equal(commandFile(dir), commandFor('qa-core-review'));
});

test('init --claude --force replaces only the command and the skill, never a hook, and without --force a changed file is kept', (t) => {
  const settings = { hooks: { Stop: [{ hooks: [{ type: 'command', command: 'qa-core-review hook claude-stop', timeout: 3600 }] }] } };
  const dir = tempDir(t, {
    '.claude/settings.json': `${JSON.stringify(settings, null, 2)}\n`,
    '.claude/commands/qa-review.md': 'my own version\n',
    '.claude/skills/qa-core-review/SKILL.md': 'my own skill\n',
    '.claude/commands/other.md': 'another command\n',
  });
  const kept = ok(['init', '--claude'], dir);
  assert.match(kept, /\.claude\/commands\/qa-review\.md is already there and was changed, so it was kept\. Use --force to replace it\./);
  assert.match(kept, /\.claude\/skills\/qa-core-review\/SKILL\.md is already there and was changed, so it was kept\. Use --force to replace it\./);
  assert.equal(fs.readFileSync(path.join(dir, '.claude', 'commands', 'qa-review.md'), 'utf8'), 'my own version\n');

  // The user changes the timeout of a hook this tool added. --force keeps it.
  const tuned = JSON.parse(settingsOf(dir));
  tuned.hooks.PostToolUse[0].hooks[0].timeout = 60;
  fs.writeFileSync(path.join(dir, '.claude', 'settings.json'), `${JSON.stringify(tuned, null, 2)}\n`);
  const forced = ok(['init', '--claude', '--force'], dir);
  assert.match(forced, /Replaced \.claude\/commands\/qa-review\.md\nReplaced \.claude\/skills\/qa-core-review\/SKILL\.md\n$/);
  assert.deepEqual(JSON.parse(settingsOf(dir)), tuned);
  assert.equal(commandFile(dir), commandFor('qa-core-review'));
  assert.equal(fs.readFileSync(path.join(dir, '.claude', 'skills', 'qa-core-review', 'SKILL.md'), 'utf8'), read('skill', 'SKILL.md'));
  assert.equal(fs.readFileSync(path.join(dir, '.claude', 'commands', 'other.md'), 'utf8'), 'another command\n');
  // --force with --claude does not write a config file either.
  assert.ok(!fs.existsSync(path.join(dir, 'qa-core-review.config.json')));
});

test('init --claude leaves a settings file it cannot merge safely as it is and exits 2', (t) => {
  for (const [text, message] of [
    ['{ "hooks": ', /\.claude\/settings\.json is not valid JSON \(.*\), so it was not changed\. Fix it and run init --claude again/],
    ['[1, 2]\n', /\.claude\/settings\.json does not hold a JSON object, so it was not changed/],
    ['{ "hooks": [] }\n', /\.claude\/settings\.json was not changed, because "hooks" is not an object\. Add the hooks by hand, see docs\/integrations\.md/],
    ['{ "hooks": { "Stop": {} } }\n', /because "hooks\.Stop" is not a list/],
  ]) {
    const dir = tempDir(t, { '.claude/settings.json': text });
    const result = run(['init', '--claude'], dir);
    assert.equal(result.status, 2, text);
    assert.match(result.stderr, message);
    assert.equal(settingsOf(dir), text);
    assert.ok(!fs.existsSync(path.join(dir, '.claude', 'commands')), 'nothing else is written either');
  }
  // An empty settings file is read as no settings.
  const dir = tempDir(t, { '.claude/settings.json': '' });
  ok(['init', '--claude'], dir);
  assert.deepEqual(JSON.parse(settingsOf(dir)), { hooks: hooks('qa-core-review') });
});

test('init --claude can run with the other targets, and --help names it', (t) => {
  const dir = tempDir(t);
  const out = ok(['init', '--claude', '--config', 'yaml'], dir);
  assert.match(out, /^Wrote qa-core-review\.config\.yaml\nThe hooks and the \/qa-review command run /);
  assert.deepEqual(fs.readdirSync(dir).sort(), ['.claude', 'qa-core-review.config.yaml']);
  const help = ok(['init', '--help'], dir);
  assert.match(help, /\[--claude\]/);
  assert.match(help, /--claude {15}Add the Claude Code hooks to \.claude\/settings\.json/);
  assert.match(help, /It never changes hooks in \.claude\/settings\.json or \.cursor\/hooks\.json\./);
});

test('init --claude with claude.stopGate "ui" gives the Stop hook an hour, raises a shorter timeout that is there, and keeps a longer one', (t) => {
  const ui = `${JSON.stringify({ claude: { stopGate: 'ui' } })}\n`;
  // A new settings file: the Stop hook gets 3600 seconds, the post-edit hook keeps 30.
  const fresh = tempDir(t, { 'qa-core-review.config.json': ui });
  ok(['init', '--claude'], fresh);
  const written = JSON.parse(settingsOf(fresh));
  assert.equal(written.hooks.Stop[0].hooks[0].timeout, 3600);
  assert.equal(written.hooks.PostToolUse[0].hooks[0].timeout, 30);

  // Hooks from an earlier run with "report", then the gate is switched to "ui": only the Stop
  // hook of this tool changes. Another Stop hook and the post-edit hook are left as they are.
  const before = { hooks: { ...hooks('qa-core-review'), Stop: [{ hooks: [{ type: 'command', command: './notify.sh', timeout: 5 }] }, ...hooks('qa-core-review').Stop] } };
  const dir = tempDir(t, { '.claude/settings.json': `${JSON.stringify(before, null, 2)}\n`, 'qa-core-review.config.json': ui });
  const out = ok(['init', '--claude'], dir);
  assert.match(out, /Set the timeout of the Stop hook \(claude-stop\) in \.claude\/settings\.json to 3600 seconds, because claude\.stopGate is "ui"/);
  assert.match(out, /already runs the PostToolUse hook \(claude-post-edit\)\. Nothing to do\./);
  const after = JSON.parse(settingsOf(dir));
  assert.deepEqual(after.hooks.Stop[0], before.hooks.Stop[0]);
  assert.equal(after.hooks.Stop[1].hooks[0].timeout, 3600);
  assert.deepEqual(after.hooks.PostToolUse, before.hooks.PostToolUse);
  // A second run changes nothing.
  const second = settingsOf(dir);
  assert.match(ok(['init', '--claude'], dir), /already runs the Stop hook \(claude-stop\)\. Nothing to do\./);
  assert.equal(settingsOf(dir), second);

  // No timeout means the 600 seconds of Claude Code, so it is raised too; a longer one is kept.
  const none = tempDir(t, { '.claude/settings.json': JSON.stringify({ hooks: { Stop: [{ hooks: [{ type: 'command', command: 'npx --no-install qa-core-review hook claude-stop' }] }] } }), 'qa-core-review.config.json': ui });
  ok(['init', '--claude'], none);
  assert.equal(JSON.parse(settingsOf(none)).hooks.Stop[0].hooks[0].timeout, 3600);
  const long = tempDir(t, { '.claude/settings.json': JSON.stringify({ hooks: { Stop: [{ hooks: [{ type: 'command', command: 'qa-core-review hook claude-stop', timeout: 7200 }] }] } }), 'qa-core-review.config.json': ui });
  ok(['init', '--claude'], long);
  assert.equal(JSON.parse(settingsOf(long)).hooks.Stop[0].hooks[0].timeout, 7200);

  // With "report" a short timeout that is there is left alone.
  const report = tempDir(t, { '.claude/settings.json': `${JSON.stringify({ hooks: hooks('qa-core-review') }, null, 2)}\n` });
  const kept = settingsOf(report);
  ok(['init', '--claude'], report);
  assert.equal(settingsOf(report), kept);
});
