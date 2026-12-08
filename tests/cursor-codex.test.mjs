// Cursor and Codex setup (SPEC.md Section 14.2, Milestone 20): `init --cursor`, `init --codex`
// and `hook cursor-stop`, run on dist/cli.js, plus the Codex Stop hook input read by `hook claude-stop`.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { loadConfig, matchGlob } from '../dist/index.js';
import { agentGlobs, CODEX_BEGIN, CODEX_END, cursorGlobs, expandBraces, mergeCursorHooks, withCodexSection } from '../dist/integrations/agents.js';
import { repoRoot } from './helpers/schema.mjs';

const cliPath = path.join(repoRoot, 'dist', 'cli.js');
const hasGit = spawnSync('git', ['--version'], { encoding: 'utf8' }).status === 0;
const needsGit = hasGit ? {} : { skip: 'git is not installed, so the stop hooks cannot be tested here' };
const env = { ...process.env };
delete env.CLAUDE_PROJECT_DIR;
delete env.NO_COLOR;

const run = (args, cwd, input) => spawnSync(process.execPath, [cliPath, ...args], { cwd, input, encoding: 'utf8', windowsHide: true, shell: false, env });
const ok = (args, cwd) => {
  const result = run(args, cwd);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stderr, '');
  return result.stdout;
};
const read = (...parts) => fs.readFileSync(path.join(repoRoot, ...parts), 'utf8');

function project(t, files = {}) {
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'qcr-agents-')));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const write = (file, text) => {
    fs.mkdirSync(path.dirname(path.join(dir, file)), { recursive: true });
    fs.writeFileSync(path.join(dir, file), text);
  };
  for (const [file, text] of Object.entries(files)) write(file, text);
  return { dir, write, text: (file) => fs.readFileSync(path.join(dir, ...file.split('/')), 'utf8') };
}

/** Every file under the folder with its bytes, to prove that a run changed nothing. */
function snapshot(dir) {
  const out = {};
  const walk = (folder, prefix) => {
    for (const entry of fs.readdirSync(folder, { withFileTypes: true })) {
      if (entry.isDirectory()) walk(path.join(folder, entry.name), `${prefix}${entry.name}/`);
      else out[`${prefix}${entry.name}`] = fs.readFileSync(path.join(folder, entry.name)).toString('base64');
    }
  };
  walk(dir, '');
  return out;
}

/** The front matter of a Cursor rule, read line by line as Cursor writes it (globs is not quoted). */
function frontMatter(rule) {
  const match = /^---\n([\s\S]*?)\n---\n/.exec(rule);
  assert.ok(match, 'the rule starts with front matter');
  return Object.fromEntries(match[1].split('\n').map((line) => [line.slice(0, line.indexOf(':')), line.slice(line.indexOf(':') + 1).trim()]));
}
const ruleGlobs = (dir) => {
  const line = frontMatter(fs.readFileSync(path.join(dir, '.cursor', 'rules', 'qa-core-review.mdc'), 'utf8')).globs;
  return line === '' ? [] : line.split(', ');
};

const MANIFESTS = {
  js: { 'package.json': '{ "devDependencies": { "@playwright/test": "^1.49.0" } }\n', 'tests/cart.spec.ts': "import { test } from '@playwright/test';\n", 'e2e/login.cy.js': 'describe("login", () => {});\n' },
  python: { 'pyproject.toml': '[tool.pytest.ini_options]\n', 'tests/test_cart.py': 'def test_total():\n    assert 1 == 1\n', 'shop/cart_test.py': '' },
  java: { 'pom.xml': '<project><dependencies><dependency><artifactId>junit-jupiter</artifactId></dependency></dependencies></project>\n', 'src/test/java/shop/CartTest.java': 'class CartTest {}\n' },
};
const PYTHON_GLOBS = ['**/test_*.py', '**/*_test.py', '**/tests/**/*.py', '**/test/**/*.py'];
const JAVA_GLOBS = ['**/src/test/java/**/*.java', '**/*Test.java', '**/*Tests.java', '**/*IT.java', '**/Test*.java'];
const SOURCE = ['ts', 'tsx', 'js', 'jsx', 'mjs', 'cjs', 'mts', 'cts'];
const JS_GLOBS = [
  ...['spec', 'test', 'cy'].flatMap((kind) => SOURCE.map((ext) => `**/*.${kind}.${ext}`)),
  ...['tests', 'test', 'e2e', '__tests__', 'cypress/e2e', 'specs'].flatMap((folder) => SOURCE.map((ext) => `**/${folder}/**/*.${ext}`)),
];
const JS_INCLUDE = ['**/*.{spec,test,cy}.{ts,tsx,js,jsx,mjs,cjs,mts,cts}', '**/{tests,test,e2e,__tests__,cypress/e2e,specs}/**/*.{ts,tsx,js,jsx,mjs,cjs,mts,cts}'];

test('the templates: a Cursor rule with description, globs and alwaysApply, and an AGENTS.md section between two markers', () => {
  const rule = read('templates', 'cursor', 'qa-core-review.mdc');
  assert.deepEqual(frontMatter(rule), {
    description: 'After you write or edit tests in any language, review them with qa-core-review and fix what it finds',
    globs: '{{globs}}',
    alwaysApply: 'false',
  });
  const snippet = read('templates', 'codex', 'AGENTS.snippet.md');
  assert.ok(snippet.startsWith(`${CODEX_BEGIN}\n## Test review with qa-core-review\n\n{{testFiles}}\n`));
  assert.ok(snippet.endsWith(`\n${CODEX_END}\n`));
  for (const text of [rule, snippet]) {
    // init fills in the command it detected, as for the hooks.
    assert.match(text, /\n1\. Run `\{\{command\}\} --diff HEAD`\. It reviews/);
    assert.doesNotMatch(text, /npx/);
    assert.match(text, /\n3\. Never delete a test, skip it, or weaken an assertion to make a finding go away\./);
    assert.match(text, /`qa-core-review-disable-next-line <id> -- <reason>`/);
  }
});

test('expandBraces: alternatives, nested braces, escapes, and globs Cursor can read', () => {
  assert.deepEqual(expandBraces('**/*.py'), ['**/*.py']);
  assert.deepEqual(expandBraces('**/*.{spec,test}.{ts,js}'), ['**/*.spec.ts', '**/*.spec.js', '**/*.test.ts', '**/*.test.js']);
  assert.deepEqual(expandBraces('a/{b,c{d,e}}/f'), ['a/b/f', 'a/cd/f', 'a/ce/f']);
  assert.deepEqual(expandBraces('a\\{b,c}'), ['a\\{b,c}']);
  assert.deepEqual(expandBraces('a{b,c'), ['a{b,c']);
  assert.equal(cursorGlobs(JS_INCLUDE), JS_GLOBS.join(', '));
  // A glob that still has a comma after the expansion cannot be written: Cursor would split it.
  assert.equal(cursorGlobs(['a\\{b,c}', '**/*.py', '**/*.py']), '**/*.py');
});

test('init --cursor and init --codex write the globs of the detected adapters only: JS/TS, Python, Java and mixed projects', (t) => {
  const cases = [
    ['js', MANIFESTS.js, JS_GLOBS, JS_INCLUDE, 'js (JavaScript, TypeScript)'],
    ['python', MANIFESTS.python, PYTHON_GLOBS, PYTHON_GLOBS, 'python (Python)'],
    ['java', MANIFESTS.java, JAVA_GLOBS, JAVA_GLOBS, 'java (Java)'],
    ['mixed', { ...MANIFESTS.js, ...MANIFESTS.python, ...MANIFESTS.java }, [...JS_GLOBS, ...PYTHON_GLOBS, ...JAVA_GLOBS], [...JS_INCLUDE, ...PYTHON_GLOBS, ...JAVA_GLOBS], 'js (JavaScript, TypeScript), python (Python), java (Java)'],
  ];
  for (const [name, files, globs, include, covered] of cases) {
    const { dir, text } = project(t, files);
    const out = ok(['init', '--cursor', '--codex'], dir);
    assert.equal(out, [
      `Test files of: ${covered}.`,
      'Wrote .cursor/rules/qa-core-review.mdc',
      'The stop hook and the rule run `qa-core-review`: this project has no package.json with qa-core-review installed, so the qa-core-review binary on PATH is used.',
      'Wrote .cursor/hooks.json',
      'Added the stop hook to .cursor/hooks.json: qa-core-review hook cursor-stop',
      'The AGENTS.md section runs `qa-core-review`: this project has no package.json with qa-core-review installed, so the qa-core-review binary on PATH is used.',
      'Wrote AGENTS.md',
      '',
    ].join('\n'), name);
    assert.deepEqual(ruleGlobs(dir), globs, name);
    // Every test file of the sample project matches a glob of the rule.
    for (const file of Object.keys(files).filter((file) => /(test|spec|cy)[^/]*$|Test\.java$/.test(file))) {
      assert.ok(globs.some((glob) => matchGlob(glob, file)), `${name}: ${file}`);
    }
    assert.equal(text('.cursor/rules/qa-core-review.mdc'), read('templates', 'cursor', 'qa-core-review.mdc').replace('{{globs}}', globs.join(', ')).replace('{{command}}', 'qa-core-review'));
    assert.deepEqual(JSON.parse(text('.cursor/hooks.json')), { version: 1, hooks: { stop: [{ command: 'qa-core-review hook cursor-stop', timeout: 120 }] } });
    assert.equal(text('AGENTS.md'), read('templates', 'codex', 'AGENTS.snippet.md').replace('{{testFiles}}', `Test files in this project match ${include.map((glob) => `\`${glob}\``).join(', ')}.`).replace('{{command}}', 'qa-core-review'));
    for (const file of ['.cursor/rules/qa-core-review.mdc', 'AGENTS.md']) assert.match(text(file), /\n1\. Run `qa-core-review --diff HEAD`\. /, `${name}: ${file}`);
    // No config file: the agent targets alone set up only the agents.
    assert.ok(!fs.existsSync(path.join(dir, 'qa-core-review.config.json')));

    // A second run changes nothing, byte for byte, and says so.
    const before = snapshot(dir);
    assert.equal(ok(['init', '--cursor', '--codex', '--root', dir], repoRoot), [
      `Test files of: ${covered}.`,
      '.cursor/rules/qa-core-review.mdc is already there and up to date. Nothing to do.',
      'The stop hook and the rule run `qa-core-review`: this project has no package.json with qa-core-review installed, so the qa-core-review binary on PATH is used.',
      '.cursor/hooks.json already runs the stop hook (cursor-stop). Nothing to do.',
      'The AGENTS.md section runs `qa-core-review`: this project has no package.json with qa-core-review installed, so the qa-core-review binary on PATH is used.',
      'AGENTS.md already has the qa-core-review section and it is up to date. Nothing to do.',
      '',
    ].join('\n'), name);
    assert.deepEqual(snapshot(dir), before, name);
  }
});

test('init --cursor: no detected language gives empty globs, Tier 3 files are named, and config include and generic entries count', (t) => {
  const empty = project(t);
  const out = ok(['init', '--cursor'], empty.dir);
  assert.match(out, /^No test files or projects of a language with static rules were found, so the globs are empty\. Run init again with --force after you add tests\.\n/);
  assert.equal(frontMatter(empty.text('.cursor/rules/qa-core-review.mdc')).globs, '');
  assert.match(empty.text('.cursor/rules/qa-core-review.mdc'), /\nglobs:\nalwaysApply: false\n/);
  ok(['init', '--codex'], empty.dir);
  assert.match(empty.text('AGENTS.md'), /\nNo test files were found when this section was written\. It applies to test files in any language that qa-core-review reviews\.\n/);

  const swift = project(t, { 'Package.swift': '// swift-tools-version:5.9\n', 'Tests/CartTests.swift': 'import XCTest\n', ...MANIFESTS.python });
  assert.match(ok(['init', '--cursor'], swift.dir), /^Test files of: python \(Python\)\.\nNot covered, because qa-core-review has no static rules for them yet: Swift \(a "generic" config entry with patterns adds them\)\.\n/);
  assert.deepEqual(ruleGlobs(swift.dir), PYTHON_GLOBS);

  const generic = { glob: '**/*Tests.swift', language: 'swift', patterns: { testPattern: '^\\s*func test', assertionPattern: 'XCTAssert' } };
  swift.write('qa-core-review.config.json', JSON.stringify({ generic: [generic, { glob: '**/*Spec.scala', language: 'scala' }] }));
  assert.match(ok(['init', '--cursor', '--force'], swift.dir), /^Test files of: python \(Python\), generic \(Swift, from the config\)\.\nReplaced \.cursor\/rules\/qa-core-review\.mdc\n/);
  assert.deepEqual(ruleGlobs(swift.dir), [...PYTHON_GLOBS, '**/*Tests.swift']);

  swift.write('qa-core-review.config.json', JSON.stringify({ include: ['qa/**/*.{py,ts}'] }));
  assert.match(ok(['init', '--cursor', '--force'], swift.dir), /^Test files of: the include globs of the config\.\n/);
  assert.deepEqual(ruleGlobs(swift.dir), ['qa/**/*.py', 'qa/**/*.ts']);
  // The library function gives the same answer.
  assert.deepEqual(agentGlobs(swift.dir, loadConfig({ root: swift.dir }).config), { globs: ['qa/**/*.{py,ts}'], covered: ['the include globs of the config'], skipped: [] });
});

test('init --cursor keeps every hook and rule of the user, adds nothing twice, and uses npx when the project has the tool', (t) => {
  const hooks = { version: 1, hooks: { afterFileEdit: [{ command: './scripts/format.sh' }], stop: [{ command: '.cursor/hooks/notify.sh', loop_limit: null }] }, extra: true };
  const { dir, text } = project(t, {
    ...MANIFESTS.js,
    'package.json': JSON.stringify({ devDependencies: { 'qa-core-review': '^0.1.0', '@playwright/test': '^1.49.0' } }),
    '.cursor/hooks.json': `${JSON.stringify(hooks, null, 4)}\n`,
    '.cursor/rules/style.mdc': '---\nalwaysApply: true\n---\nUse two spaces.\n',
  });
  const out = ok(['init', '--cursor'], dir);
  assert.match(out, /\nThe stop hook and the rule run `npx --no-install qa-core-review`: package\.json lists qa-core-review in devDependencies\.\nAdded the stop hook to \.cursor\/hooks\.json: npx --no-install qa-core-review hook cursor-stop\n$/);
  assert.match(text('.cursor/rules/qa-core-review.mdc'), /\n1\. Run `npx --no-install qa-core-review --diff HEAD`\. /);
  assert.deepEqual(JSON.parse(text('.cursor/hooks.json')), {
    ...hooks,
    hooks: { ...hooks.hooks, stop: [...hooks.hooks.stop, { command: 'npx --no-install qa-core-review hook cursor-stop', timeout: 120 }] },
  });
  assert.match(text('.cursor/hooks.json'), /^\{\n {2}"version": 1,\n/);
  assert.equal(text('.cursor/rules/style.mdc'), '---\nalwaysApply: true\n---\nUse two spaces.\n');
  const before = snapshot(dir);
  ok(['init', '--cursor'], dir);
  assert.deepEqual(snapshot(dir), before);

  // A hooks file without a version gets version 1. One that runs the binary already gets nothing new.
  const bare = project(t, { '.cursor/hooks.json': '{ "hooks": { "stop": [{ "command": "qa-core-review.cmd hook cursor-stop" }] } }\n' });
  assert.match(ok(['init', '--cursor'], bare.dir), /\.cursor\/hooks\.json already runs the stop hook \(cursor-stop\)\. Nothing to do\.\n$/);
  assert.equal(bare.text('.cursor/hooks.json'), '{ "hooks": { "stop": [{ "command": "qa-core-review.cmd hook cursor-stop" }] } }\n');
  const unversioned = { hooks: {} };
  assert.deepEqual(mergeCursorHooks(unversioned, 'qa-core-review'), { changed: true, line: 'Added the stop hook to .cursor/hooks.json: qa-core-review hook cursor-stop' });
  assert.deepEqual(unversioned, { hooks: { stop: [{ command: 'qa-core-review hook cursor-stop', timeout: 120 }] }, version: 1 });
});

test('init --cursor leaves a hooks file it cannot merge as it is, writes nothing, and exits 2', (t) => {
  for (const [hooksText, message] of [
    ['{ "hooks": ', /\.cursor\/hooks\.json is not valid JSON \(.*\), so it was not changed\. Fix it and run init --cursor again/],
    ['[]\n', /\.cursor\/hooks\.json does not hold a JSON object, so it was not changed/],
    ['{ "hooks": [] }\n', /\.cursor\/hooks\.json was not changed, because "hooks" is not an object\. Add the hook by hand, see docs\/integrations\.md/],
    ['{ "version": 1, "hooks": { "stop": {} } }\n', /because "hooks\.stop" is not a list/],
  ]) {
    const { dir, text } = project(t, { '.cursor/hooks.json': hooksText });
    const result = run(['init', '--cursor'], dir);
    assert.deepEqual([result.status, result.stdout], [2, ''], hooksText);
    assert.match(result.stderr, message);
    assert.equal(text('.cursor/hooks.json'), hooksText);
    assert.ok(!fs.existsSync(path.join(dir, '.cursor', 'rules')), 'the rule is not written either');
  }
});

test('init --cursor --force replaces only the rule, never a hook; without --force a changed rule is kept', (t) => {
  const { dir, write, text } = project(t, MANIFESTS.python);
  ok(['init', '--cursor'], dir);
  const rule = text('.cursor/rules/qa-core-review.mdc');
  write('.cursor/rules/qa-core-review.mdc', 'my own rule\n');
  const tuned = JSON.parse(text('.cursor/hooks.json'));
  tuned.hooks.stop[0].timeout = 300;
  write('.cursor/hooks.json', `${JSON.stringify(tuned, null, 2)}\n`);
  assert.match(ok(['init', '--cursor'], dir), /\n\.cursor\/rules\/qa-core-review\.mdc is already there and was changed, so it was kept\. Use --force to replace it\.\n/);
  assert.equal(text('.cursor/rules/qa-core-review.mdc'), 'my own rule\n');
  assert.match(ok(['init', '--cursor', '--force'], dir), /\nReplaced \.cursor\/rules\/qa-core-review\.mdc\n/);
  assert.equal(text('.cursor/rules/qa-core-review.mdc'), rule);
  assert.deepEqual(JSON.parse(text('.cursor/hooks.json')), tuned);
});

test('init --codex adds the section at the end of an AGENTS.md and keeps the rest byte for byte, also with CRLF', (t) => {
  const section = (dir) => read('templates', 'codex', 'AGENTS.snippet.md').replace('{{testFiles}}', `Test files in this project match ${PYTHON_GLOBS.map((glob) => `\`${glob}\``).join(', ')}.`).replace('{{command}}', 'qa-core-review');
  for (const [mine, joined] of [
    ['# My project\n\nRun `make test`.\n', (s) => `# My project\n\nRun \`make test\`.\n\n${s}`],
    ['# My project\n\nRun `make test`.', (s) => `# My project\n\nRun \`make test\`.\n\n${s}`],
    ['# My project\n\n', (s) => `# My project\n\n${s}`],
    ['# My project\r\n\r\nRun `make test`.\r\n', (s) => `# My project\r\n\r\nRun \`make test\`.\r\n\r\n${s.replace(/\n/g, '\r\n')}`],
  ]) {
    const { dir, text } = project(t, { ...MANIFESTS.python, 'AGENTS.md': mine });
    assert.match(ok(['init', '--codex'], dir), /\nAdded the qa-core-review section to the end of AGENTS\.md\n$/);
    assert.equal(text('AGENTS.md'), joined(section(dir)), JSON.stringify(mine));
    const before = snapshot(dir);
    assert.match(ok(['init', '--codex'], dir), /\nAGENTS\.md already has the qa-core-review section and it is up to date\. Nothing to do\.\n$/);
    assert.deepEqual(snapshot(dir), before);
  }
  // An empty AGENTS.md is written as the section alone.
  const blank = project(t, { 'AGENTS.md': '\n' });
  assert.match(ok(['init', '--codex'], blank.dir), /\nWrote AGENTS\.md\n$/);
  assert.ok(blank.text('AGENTS.md').startsWith(CODEX_BEGIN));
});

test('init --codex: a section that is there is kept without --force; --force replaces the section and nothing else', (t) => {
  const old = `${CODEX_BEGIN}\nRun the review.\n${CODEX_END}`;
  const { dir, write, text } = project(t, { ...MANIFESTS.java, 'AGENTS.md': `# Mine\n\n${old}\n\n## Build\n\nRun mvn verify.\n` });
  assert.match(ok(['init', '--codex'], dir), /\nAGENTS\.md already has the qa-core-review section \(<!-- qa-core-review -->\), so it was not changed\. Use --force to replace the section\.\n$/);
  assert.equal(text('AGENTS.md'), `# Mine\n\n${old}\n\n## Build\n\nRun mvn verify.\n`);
  assert.match(ok(['init', '--codex', '--force'], dir), /\nReplaced the qa-core-review section of AGENTS\.md\n$/);
  const fresh = read('templates', 'codex', 'AGENTS.snippet.md').replace('{{testFiles}}', `Test files in this project match ${JAVA_GLOBS.map((glob) => `\`${glob}\``).join(', ')}.`).replace('{{command}}', 'qa-core-review');
  assert.equal(text('AGENTS.md'), `# Mine\n\n${fresh}\n## Build\n\nRun mvn verify.\n`);
  const before = snapshot(dir);
  assert.match(ok(['init', '--codex', '--force'], dir), /up to date\. Nothing to do\.\n$/);
  assert.deepEqual(snapshot(dir), before);

  // Only the begin marker: the section has no known end, so even --force changes nothing.
  write('AGENTS.md', `# Mine\n\n${CODEX_BEGIN}\nRun the review.\n`);
  assert.match(ok(['init', '--codex', '--force'], dir), /\nAGENTS\.md has <!-- qa-core-review --> but not <!-- \/qa-core-review -->, so the section cannot be replaced safely\. Delete the old section and run init --codex again\.\n$/);
  assert.equal(text('AGENTS.md'), `# Mine\n\n${CODEX_BEGIN}\nRun the review.\n`);
  assert.deepEqual(withCodexSection(null, 'x\n', false), { text: 'x\n', line: 'Wrote AGENTS.md' });
});

test('init --cursor and init --codex follow a switch between the binary and npx, and keep an edited rule or section', (t) => {
  const { dir, write, text } = project(t, MANIFESTS.js);
  ok(['init', '--cursor', '--codex'], dir);
  const binary = { rule: text('.cursor/rules/qa-core-review.mdc'), agents: text('AGENTS.md') };
  assert.match(binary.rule, /\n1\. Run `qa-core-review --diff HEAD`\. /);
  // The project installs the tool: the rule and the section were not edited, so they now run it through npx without --force.
  write('package.json', JSON.stringify({ devDependencies: { '@playwright/test': '^1.49.0', 'qa-core-review': '^0.1.0' } }));
  const out = ok(['init', '--cursor', '--codex'], dir);
  assert.match(out, /\nReplaced \.cursor\/rules\/qa-core-review\.mdc, so it runs the tool the way this project has it\.\n/);
  assert.match(out, /\nThe AGENTS\.md section runs `npx --no-install qa-core-review`: package\.json lists qa-core-review in devDependencies\.\nReplaced the qa-core-review section of AGENTS\.md, so it runs the tool the way this project has it\n$/);
  assert.equal(text('.cursor/rules/qa-core-review.mdc'), binary.rule.replace('`qa-core-review --diff HEAD`', '`npx --no-install qa-core-review --diff HEAD`'));
  assert.equal(text('AGENTS.md'), binary.agents.replace('`qa-core-review --diff HEAD`', '`npx --no-install qa-core-review --diff HEAD`'));
  // The stop hook is the one there already (with the binary): it is not added twice.
  assert.equal(JSON.parse(text('.cursor/hooks.json')).hooks.stop.length, 1);

  // Edited by the user: kept without --force, even though the command changed.
  write('.cursor/rules/qa-core-review.mdc', `${binary.rule}Also run the unit tests.\n`);
  write('AGENTS.md', `# Mine\n\n${binary.agents.replace('5. Run step 1 again', '5. Run the unit tests, then step 1 again')}`);
  const kept = ok(['init', '--cursor', '--codex'], dir);
  assert.match(kept, /\n\.cursor\/rules\/qa-core-review\.mdc is already there and was changed, so it was kept\. Use --force to replace it\.\n/);
  assert.match(kept, /\nAGENTS\.md already has the qa-core-review section \(<!-- qa-core-review -->\), so it was not changed\. Use --force to replace the section\.\n$/);
  assert.match(text('AGENTS.md'), /5\. Run the unit tests, then step 1 again/);
  // The section of the AGENTS.md of a project, with the other command and CRLF line ends, is still this tool's own.
  write('AGENTS.md', `# Mine\r\n\r\n${binary.agents.replace(/\n/g, '\r\n')}`);
  assert.match(ok(['init', '--codex'], dir), /\nReplaced the qa-core-review section of AGENTS\.md, so it runs the tool the way this project has it\n$/);
  assert.equal(text('AGENTS.md'), `# Mine\r\n\r\n${binary.agents.replace('`qa-core-review --diff HEAD`', '`npx --no-install qa-core-review --diff HEAD`').replace(/\n/g, '\r\n')}`);
});

test('init --cursor --codex can run with the other targets, and --help names them', (t) => {
  const { dir } = project(t, MANIFESTS.python);
  const out = ok(['init', '--config', 'yaml', '--cursor', '--codex', '--claude'], dir);
  assert.match(out, /^Wrote qa-core-review\.config\.yaml\nThe hooks and the \/qa-review command run /);
  // Detection runs once for both agents.
  assert.equal(out.match(/^Test files of: /gm).length, 1);
  assert.deepEqual(fs.readdirSync(dir).sort(), ['.claude', '.cursor', 'AGENTS.md', 'pyproject.toml', 'qa-core-review.config.yaml', 'shop', 'tests']);
  const help = ok(['init', '--help'], dir);
  assert.match(help, /\[--claude\] \[--cursor\] \[--codex\] \[--force\]/);
  assert.match(help, /\n {2}--cursor {15}Write the Cursor rule \.cursor\/rules\/qa-core-review\.mdc/);
  assert.match(help, /\n {2}--codex {16}Add the qa-core-review section to AGENTS\.md/);
  assert.match(help, /It never changes hooks in \.claude\/settings\.json or \.cursor\/hooks\.json\./);
});

// The stop hooks need a git repo: they review what changed since the last commit.
function gitProject(t, files) {
  const p = project(t, files);
  const git = (...args) => {
    const ran = spawnSync('git', args, { cwd: p.dir, encoding: 'utf8' });
    assert.equal(ran.status, 0, `git ${args.join(' ')}: ${ran.stderr}`);
  };
  git('init', '-q');
  for (const [key, value] of [['user.name', 'Hook Test'], ['user.email', 'hook-test@example.test'], ['core.autocrlf', 'false'], ['commit.gpgsign', 'false']]) git('config', key, value);
  git('add', '-A');
  git('commit', '-q', '-m', 'commit');
  return p;
}
function input(agent, name, root) {
  const fill = (value) => (typeof value === 'string' ? value.replace('__ROOT__', root).replace('__HOME__', os.homedir())
    : Array.isArray(value) ? value.map(fill) : value !== null && typeof value === 'object' ? Object.fromEntries(Object.entries(value).map(([key, inner]) => [key, fill(inner)])) : value);
  return JSON.stringify(fill(JSON.parse(read('fixtures', 'hooks', agent, `${name}.json`))));
}
const silent = (ran) => assert.deepEqual([ran.status, ran.stdout, ran.stderr], [0, '', '']);
const BAD_PY = 'from shop.cart import Cart\n\n\ndef test_total():\n    Cart().total()\n';

test('hook cursor-stop: no output when clean or aborted; with error findings it prints {"followup_message":...} and exits 0', needsGit, (t) => {
  const { dir, write } = gitProject(t, { ...MANIFESTS.python, '.gitignore': '.qa-core/\n' });
  // The hook reads the folder from workspace_roots, so it works from any cwd.
  silent(run(['hook', 'cursor-stop'], repoRoot, input('cursor', 'stop', dir)));
  write('tests/test_cart.py', BAD_PY);
  silent(run(['hook', 'cursor-stop'], repoRoot, input('cursor', 'stop-aborted', dir)));
  const ran = run(['hook', 'cursor-stop'], repoRoot, input('cursor', 'stop', dir));
  assert.equal(ran.status, 0, ran.stderr);
  assert.equal(ran.stderr, '');
  const output = JSON.parse(ran.stdout);
  assert.deepEqual(Object.keys(output), ['followup_message']);
  assert.match(output.followup_message, /^# Test review feedback from qa-core-review\n\nOutcome: CHANGES REQUESTED\n/);
  assert.match(output.followup_message, /\n### tests\/test_cart\.py:4 "test_total" \(Python, pytest\)\n- QCR-A001 \(line 4\)/);
  // No workspace_roots: the folder the hook runs in, which is the project for a Cursor project hook.
  const plain = run(['hook', 'cursor-stop'], dir, JSON.stringify({ hook_event_name: 'stop', status: 'completed', loop_count: 1 }));
  assert.equal(JSON.parse(plain.stdout).followup_message, output.followup_message);
  // A bug or bad input never blocks the agent: one line, exit 0.
  const bad = run(['hook', 'cursor-stop'], dir, 'not json');
  assert.deepEqual([bad.status, bad.stdout], [0, '']);
  assert.match(bad.stderr, /^qa-core-review: hook cursor-stop skipped because of an internal error: .*\n$/);
  // Outside git: one line, nothing reviewed.
  const outside = project(t, { 'tests/test_cart.py': BAD_PY });
  const notGit = run(['hook', 'cursor-stop'], outside.dir, input('cursor', 'stop', outside.dir));
  assert.deepEqual([notGit.status, notGit.stdout], [0, '']);
  assert.equal(notGit.stderr, 'qa-core-review: the stop hook reviews the test files changed since the last commit, and this folder is not in a git repository. Nothing was reviewed.\n');
});

test('the optional Codex Stop hook: hook claude-stop reads the Codex input and answers in the format Codex reads', needsGit, (t) => {
  const { dir, write } = gitProject(t, { ...MANIFESTS.python, '.gitignore': '.qa-core/\n' });
  silent(run(['hook', 'claude-stop'], repoRoot, input('codex', 'stop', dir)));
  write('tests/test_cart.py', BAD_PY);
  silent(run(['hook', 'claude-stop'], repoRoot, input('codex', 'stop-active', dir)));
  const ran = run(['hook', 'claude-stop'], repoRoot, input('codex', 'stop', dir));
  assert.equal(ran.status, 0, ran.stderr);
  const output = JSON.parse(ran.stdout);
  assert.deepEqual(Object.keys(output), ['decision', 'reason']);
  assert.equal(output.decision, 'block');
  assert.match(output.reason, /\n### tests\/test_cart\.py:4 "test_total" \(Python, pytest\)\n/);
});
