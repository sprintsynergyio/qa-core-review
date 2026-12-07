# Agent and tool integrations

qa-core-review can check tests while an AI agent writes them, before a commit, and in CI. This page has the steps for each agent and tool. The hooks go through the same language adapters as `qa-core-review review`, so they work for test files in every supported language.

Agent docs last checked: 2026-11-30, for Claude Code, Cursor and Codex. Each section names the pages it follows.

| Tool | Command | What it sets up |
| --- | --- | --- |
| Claude Code | `qa-core-review init --claude` | Post-edit and Stop hooks, the `/qa-review` command, the skill |
| Cursor | `qa-core-review init --cursor` | A project rule with the test file globs of your languages, and a stop hook |
| Codex | `qa-core-review init --codex` | A section in `AGENTS.md`; an optional Stop hook you add by hand |
| Git pre-commit | `qa-core-review init --pre-commit` | The hook entry for the pre-commit framework |
| CI | `qa-core-review init --ci <provider>` | A pipeline file for GitHub, GitLab, Azure, Jenkins or Bitbucket |

Running `init` again is always safe: it adds nothing that is already there and says "Nothing to do".

## Claude Code

Checked in a real Claude Code session (v2.1.336, macOS) on 2026-12-04: the post-edit hook, `/qa-review`, and the review page as the Stop gate with a reject and an approve.

Claude Code docs last checked: 2026-11-30 (hooks reference at https://code.claude.com/docs/en/hooks, slash commands and skills at https://code.claude.com/docs/en/slash-commands).

`qa-core-review init --claude` sets up three things in your project:

- Two hooks in `.claude/settings.json`. After Claude writes or edits a test file, the post-edit hook reviews that file. When Claude finishes a turn, the Stop hook reviews every test file that changed since the last commit.
- The `/qa-review` command in `.claude/commands/qa-review.md`.
- The `qa-core-review` skill in `.claude/skills/qa-core-review/SKILL.md`, which tells Claude how to review and fix tests without deleting them or weakening assertions.

### Set it up

1. Install the tool. In a project with a `package.json`: `npm install --save-dev qa-core-review`. In any other project (Python, Java and so on), install the binary and make sure `qa-core-review --version` prints a version.
2. In the project folder, run `qa-core-review init --claude` (or `npx qa-core-review init --claude`). A real run (2026-12-04, in a folder whose `package.json` lists qa-core-review):

   ```
   $ qa-core-review init --claude
   The hooks and the /qa-review command run `npx --no-install qa-core-review`: package.json lists qa-core-review in devDependencies.
   Wrote .claude/settings.json
   Added the PostToolUse hook to .claude/settings.json: npx --no-install qa-core-review hook claude-post-edit
   Added the Stop hook to .claude/settings.json: npx --no-install qa-core-review hook claude-stop
   Wrote .claude/commands/qa-review.md
   Wrote .claude/skills/qa-core-review/SKILL.md
   ```

   The first line says which command the hooks and the `/qa-review` command run. It is `npx --no-install qa-core-review` when the project's `package.json` lists qa-core-review (or it is in `node_modules`), and `qa-core-review`, the binary on PATH, otherwise. `.claude/commands/qa-review.md` is written with that command, so a project that uses the binary never gets an `npx` call.
3. Check `.claude/settings.json`. Settings and hooks that were there before are kept. The tool adds one `PostToolUse` entry and one `Stop` entry:

   ```json
   {
     "hooks": {
       "PostToolUse": [
         {
           "matcher": "Write|Edit|MultiEdit",
           "hooks": [{ "type": "command", "command": "npx --no-install qa-core-review hook claude-post-edit", "timeout": 30 }]
         }
       ],
       "Stop": [
         {
           "hooks": [{ "type": "command", "command": "npx --no-install qa-core-review hook claude-stop", "timeout": 120 }]
         }
       ]
     }
   }
   ```

4. Commit `.claude/settings.json`, `.claude/commands/qa-review.md` and `.claude/skills/qa-core-review/SKILL.md`, so everyone on the team gets the same setup.
5. Start Claude Code in the project and ask it to write a test. If the test has an error finding (for example no assertion), the post-edit hook shows Claude the findings and Claude fixes the test.

Running `init --claude` again is safe: it adds no hook that is already there (with or without `npx`) and says "Nothing to do". When the project switched between the binary and `npx` since the last run, a `qa-review.md` that you did not edit is replaced with the one for the new command, and `init` says "Replaced .claude/commands/qa-review.md, so it runs the tool the way this project has it." A `qa-review.md` you edited is kept. `--force` replaces only the command and the skill files with the versions of the installed tool. It never changes or removes a hook in `.claude/settings.json`. If `.claude/settings.json` is not valid JSON, `init` changes nothing, exits 2 and says why.

### What the hooks do

**Post-edit hook** (`qa-core-review hook claude-post-edit`, after `Write`, `Edit` or `MultiEdit`):

- It reads the hook input on stdin and reviews only the file in `tool_input.file_path`, with the static rules. It loads only the grammar of that file's language. A 1,000-line file takes well under 2 seconds.
- A file that is not a test file, a file that matches `exclude`, and a file in a language with no static rules (unless a `generic` config entry gives it patterns) are skipped with no output.
- With no error finding, it exits 0 and prints nothing.
- With error findings, it prints at most 40 lines to stderr (rule id, line, test, message and fix), ending with "Fix these test problems before you continue. Do not delete tests or weaken assertions to silence them.", and exits 2. Claude Code shows that text to Claude. Warnings and info findings do not block here.

**Stop hook** (`qa-core-review hook claude-stop`, when Claude finishes a turn):

- When `stop_hook_active` is true (Claude is already going on because of a Stop hook), it exits 0 at once, so it cannot loop.
- It reviews the test files changed since the last commit, plus files git does not track yet, in all languages, like `qa-core-review --diff HEAD`. In a repository with no commit yet it reviews every file. Outside a git repository it prints one line and does nothing.
- With error findings, it prints `{"decision":"block","reason":"..."}` on stdout and exits 0. The reason is a feedback prompt in the same shape as the one the review page writes: the outcome, a "Rejected" section for each test with an error, a "Comments" section for tests with only warnings, each with the language and framework, and the command to run when done. Claude Code then keeps Claude working on the fixes.
- With no error finding, it exits 0 and prints nothing.

If a hook runs into a problem of its own (bad input, an invalid config, a baseline file that cannot be read, a bug), it prints one line to stderr and exits 0, so the tool never blocks your agent.

**With a baseline.** When `qa-core-review.baseline.json` is in the project root, both hooks accept the findings in it, like `qa-core-review` does. Only a finding that is not in the file blocks Claude, so an old suite with known problems does not keep Claude busy with them. See [config.md](config.md#accepting-findings-that-are-already-there).

### The Stop gate setting

The config key `claude.stopGate` sets what the Stop hook does:

| Value | What the Stop hook does |
| --- | --- |
| `"report"` (default) | Reviews the changed tests and sends the error findings back to Claude, as above. |
| `"off"` | Nothing. The post-edit hook still runs. |
| `"ui"` | Reviews the changed tests, opens the review page and waits for you to approve or reject each test. When you click Finish with changes requested, it sends the feedback prompt of the page to Claude as `{"decision":"block","reason":"..."}`. When you approve, Claude stops. This mode needs a longer hook `timeout`, see below. |

```json
{ "claude": { "stopGate": "off" } }
```

### The review page as the Stop gate

To decide on Claude's tests yourself each time Claude finishes:

1. Set the gate in `qa-core-review.config.json`: `{ "claude": { "stopGate": "ui" } }`.
2. Run `npx qa-core-review init --claude` again (or `qa-core-review init --claude` with the binary). With `"ui"` in the config it sets the `timeout` of the `hook claude-stop` entry in `.claude/settings.json` to `3600` (one hour), or adds the hook with that timeout. It prints `Set the timeout of the Stop hook ...` when it changed the timeout. A longer timeout that is already there is kept. Without `"ui"` the hook gets `120`, which is enough for `"report"` but not for a person: Claude Code stops a hook that runs past its timeout and throws its output away, so a review that takes longer sends nothing to Claude. If you edit `.claude/settings.json` by hand instead, set the timeout to `3600` yourself.
3. When Claude finishes a turn that changed test files, your browser opens the review page. If no browser opens, open the address in `.qa-core/review/gate-url.txt`. Approve or reject each test, add comments, then click **Finish**.
4. With changes requested, Claude gets the feedback prompt (also saved in `.qa-core/review/feedback.md`) and goes on to fix the tests. When Claude stops again, the hook sees `stop_hook_active` and lets it stop, so you review once per turn. With approved, Claude stops.

Good to know:

- Claude Code does not show what a Stop hook prints while it is running, so the address of the page is also written to `.qa-core/review/gate-url.txt` while the page is open. If no browser opens (for example on a remote machine or one with no desktop), open the address in `.qa-core/review/gate-url.txt`. The file holds one line, the full address with its token, and only your user can read it (where the system has file permissions). It is removed when you click Finish or the page closes. The token is not written anywhere else, not in a report either. `ui --gate` writes the same file, so it works for `/qa-review ui` too.
- `"ui": { "open": false }` in the config keeps the browser closed. The page then has to be opened by hand from the address in `.qa-core/review/gate-url.txt`.
- If the page is closed before Finish (Ctrl+C, the hook timeout, or 2 hours with no request), nothing is sent to Claude and Claude stops. Your decisions are kept in `.qa-core/review/session.json` for the next run.

### The /qa-review command

Type `/qa-review` in Claude Code to ask Claude to run the review on the changed tests and fix every error and warning. `/qa-review deep` also asks Claude to do the deep review of `--llm claude-code` itself (nothing is sent anywhere by the tool), which covers files in languages that have no static rules yet. `/qa-review ui` asks Claude to open the review page and apply your feedback. Claude tells you first where the address is if no browser opens (`.qa-core/review/gate-url.txt`).

The command runs the tool the same way as the hooks: `npx --no-install qa-core-review` or `qa-core-review`, as `init` printed. If `--diff HEAD` finds no changed test file, the output says so and what to run instead, for example "No test files changed since `HEAD`. Run `qa-core-review` without `--diff` to review all test files, or `--diff HEAD~1` to include the last commit."

### Notes from the Claude Code docs

- Hook timeouts are in seconds. Claude Code stops a command hook after 600 seconds when no `timeout` is set.
- The docs list `Write` and `Edit` as the file tools. The matcher also names `MultiEdit`, so older versions of Claude Code that still have that tool are covered. A name that does not exist does no harm in the matcher.
- Claude Code ends a turn after 8 Stop hook blocks in a row, whatever the hooks say.

## Cursor

Beta: the rule and the stop hook pass their tests, but have not yet been checked in a real Cursor session.

Cursor docs last checked: 2026-11-30 (project rules at https://cursor.com/docs/context/rules, hooks at https://cursor.com/docs/agent/hooks).

`qa-core-review init --cursor` sets up two things in your project:

- The project rule `.cursor/rules/qa-core-review.mdc`. Its `globs` are the test file globs of the languages found in the project, so Cursor attaches the rule when the agent works on a test file. Its `description` also lets the agent pick the rule on its own. The rule tells the agent to run `npx --no-install qa-core-review --diff HEAD` (or `qa-core-review --diff HEAD`, the command `init` picked, as for Claude Code) after it writes tests, and to fix the errors without deleting tests or weakening assertions.
- A `stop` hook in `.cursor/hooks.json`. When the agent finishes, the hook reviews the test files changed since the last commit. With error findings it sends them to the agent as a follow-up message, so the agent goes on and fixes them.

### Set it up

1. Install the tool, as in step 1 for Claude Code above.
2. In the project folder, run `qa-core-review init --cursor`. A real run (2026-12-04, in a folder with a `package.json` that lists qa-core-review and Playwright, and a `pyproject.toml`):

   ```
   $ qa-core-review init --cursor
   Test files of: js (JavaScript, TypeScript), python (Python).
   Wrote .cursor/rules/qa-core-review.mdc
   The stop hook and the rule run `npx --no-install qa-core-review`: package.json lists qa-core-review in devDependencies.
   Wrote .cursor/hooks.json
   Added the stop hook to .cursor/hooks.json: npx --no-install qa-core-review hook cursor-stop
   ```

   The first line says which languages the globs cover. They come from the detected projects and test files, the same ones `qa-core-review detect` shows. When the config has `include`, the globs are those of `include`. A language with no static rules yet (Tier 3, such as Go) is named on a line of its own and left out, unless a `generic` config entry with `patterns` covers it.
3. Check the rule. For a Python project the front matter is:

   ```
   ---
   description: After you write or edit tests in any language, review them with qa-core-review and fix what it finds
   globs: **/test_*.py, **/*_test.py, **/tests/**/*.py, **/test/**/*.py
   alwaysApply: false
   ---
   ```

   Cursor reads `globs` as one list separated by commas, so globs such as `**/*.{spec,test}.ts` are written out in full (`**/*.spec.ts, **/*.test.ts`). For a JavaScript and TypeScript project that is a long line.
4. Check `.cursor/hooks.json`. Hooks that were there before are kept. The tool adds one `stop` entry:

   ```json
   {
     "version": 1,
     "hooks": {
       "stop": [
         {
           "command": "npx --no-install qa-core-review hook cursor-stop",
           "timeout": 120
         }
       ]
     }
   }
   ```

5. Commit `.cursor/rules/qa-core-review.mdc` and `.cursor/hooks.json`.
6. Open the project in Cursor and ask the agent to write a test. The rule asks it to run the review; when it finishes, the stop hook checks the changed tests and sends any error findings back.

Running `init --cursor` again is safe: it says "Nothing to do" when the rule and the hook are there. When you add a language later, run `init --cursor --force` to write the rule with the new globs. `--force` replaces only the rule. It never changes or removes a hook in `.cursor/hooks.json`. If that file is not valid JSON, `init` changes nothing, exits 2 and says why.

### What the stop hook does

`qa-core-review hook cursor-stop` reads the hook input of Cursor on stdin.

- When `status` is `aborted` or `error`, it does nothing.
- It reviews the test files changed since the last commit, plus files git does not track yet, in the first folder of `workspace_roots` (or the folder it runs in). This is the same review as the Claude Code Stop hook.
- With error findings, it prints `{"followup_message":"..."}` and exits 0. The message is the same feedback prompt as for Claude Code. Cursor sends it to the agent as the next user message.
- With no error finding, it prints nothing. Findings in `qa-core-review.baseline.json`, when the project has one, do not count.
- A problem of its own prints one line to stderr and exits 0, so it never blocks the agent.

### Notes from the Cursor docs

- Rules must use the `.mdc` extension. A rule with `alwaysApply: false` and `globs` is applied when a matching file is in the context; its `description` lets the agent choose it otherwise.
- Project hooks run from the project folder. On Windows the desktop app runs hook commands through PowerShell, where `npx --no-install qa-core-review hook cursor-stop` works as it is.
- Cursor stops sending follow-up messages from one stop hook after 5 in a row (`loop_limit`, default 5), so the hook cannot loop.
- The `afterFileEdit` hook gets the edited file, but the docs describe no output that reaches the agent, so qa-core-review does not add one. The rule covers fast feedback after an edit.

## Codex

Beta: the `AGENTS.md` section passes its tests, but has not yet been checked in a real Codex session.

Codex docs last checked: 2026-11-30 (AGENTS.md at https://learn.chatgpt.com/docs/agent-configuration/agents-md, hooks at https://learn.chatgpt.com/docs/hooks; the old developers.openai.com links redirect there).

`qa-core-review init --codex` adds a section to `AGENTS.md` in the project folder, or creates the file. Codex reads `AGENTS.md` at the start of a run. The section names the test files of the project and tells Codex to run `npx --no-install qa-core-review --diff HEAD` (or `qa-core-review --diff HEAD`, the command `init` picked) after it writes tests, and to fix the errors without deleting tests or weakening assertions.

### Set it up

1. Install the tool, as in step 1 for Claude Code above.
2. In the project folder, run `qa-core-review init --codex`. A real run (2026-12-04, same folder as for Cursor, with an `AGENTS.md` that was there before):

   ```
   $ qa-core-review init --codex
   Test files of: js (JavaScript, TypeScript), python (Python).
   The AGENTS.md section runs `npx --no-install qa-core-review`: package.json lists qa-core-review in devDependencies.
   Added the qa-core-review section to the end of AGENTS.md
   ```

3. Check `AGENTS.md`. Your text is kept as it was. The section is at the end, between two marker lines:

   ```markdown
   <!-- qa-core-review -->
   ## Test review with qa-core-review

   Test files in this project match `**/test_*.py`, `**/*_test.py`, `**/tests/**/*.py`, `**/test/**/*.py`.

   After you write or edit a test file, and before you finish the task:

   1. Run `npx --no-install qa-core-review --diff HEAD`. ...
   ...
   <!-- /qa-core-review -->
   ```

4. Commit `AGENTS.md`.
5. Start Codex in the project and ask it to write a test. It runs the review and fixes what it finds.

Running `init --codex` again is safe: when the `<!-- qa-core-review -->` line is in `AGENTS.md`, nothing changes. The one exception: when the project switched between the binary and `npx` and you did not edit the section, the section is replaced so it runs the tool the new way (the Cursor rule works the same way). `init --codex --force` replaces the text between `<!-- qa-core-review -->` and `<!-- /qa-core-review -->` with the current section (for example after you add a language) and leaves the rest of the file byte for byte as it was. If the end marker was removed, even `--force` changes nothing and says why.

### Optional: a Stop hook for Codex

Codex has hooks. Its Stop hook reads and writes the same JSON as the Claude Code Stop hook (`cwd`, `stop_hook_active`, and `{"decision":"block","reason":"..."}`), so `qa-core-review hook claude-stop` works for Codex as it is. `init --codex` does not write it, because Codex runs a project hook only after you review and trust it. To add it:

1. Create `.codex/hooks.json` in the project (or add to the one you have):

   ```json
   {
     "hooks": {
       "Stop": [
         {
           "hooks": [{ "type": "command", "command": "npx --no-install qa-core-review hook claude-stop", "timeout": 120 }]
         }
       ]
     }
   }
   ```

   Use `qa-core-review hook claude-stop` if the tool is not in the project's `package.json`.
2. Start Codex, run `/hooks`, and trust the new hook. Codex skips a project hook until it is trusted, and again after it changes.
3. When Codex finishes a turn with error findings in the changed tests, the hook returns them as the reason, and Codex continues with them as a new prompt. With `stop_hook_active` true it does nothing, so it cannot loop.

The config key `claude.stopGate` applies to this hook too: `"off"` turns it off. For file edits, the Codex `PostToolUse` hook gets the patch in `tool_input.command` and no file path field, so there is no post-edit hook for Codex.

## Git pre-commit

The hook reviews the test files of each commit and stops the commit when a finding is an error. Full details, including Husky and Lefthook, are in [CI and pre-commit](ci.md#the-pre-commit-framework).

1. Install the [pre-commit](https://pre-commit.com) framework, if the repo does not use it yet.
2. In the root of the repo, run `qa-core-review init --pre-commit`. With no `.pre-commit-config.yaml` it writes one (`Wrote .pre-commit-config.yaml`). With one, it adds the hook at the end of `repos:` when that is safe, or prints the lines to add.
3. Run `pre-commit install` once.
4. Commit a change to a test file. Files that are not tests are skipped.

Without the framework: in a Node project with Husky, add `npx qa-core-review --staged --fail-on error` to `.husky/pre-commit`. For Lefthook, see [Lefthook](ci.md#lefthook).

## CI

The CI templates review the tests a pull request changes and fail the job on errors. Each provider has its own steps in [CI and pre-commit](ci.md).

1. In the root of the repo, run `qa-core-review init --ci <provider>`, with `github`, `gitlab`, `azure`, `jenkins` or `bitbucket`. A file that is already there is not changed: the template is printed for you to copy from.
2. Commit the file and push it on a branch.
3. Open a pull request (or merge request) that changes a test file.
4. Check where the findings show up: a sticky comment and the job summary on GitHub, the test report on GitLab, Azure, Jenkins and Bitbucket.

On GitHub you can also use the action directly; see [GitHub Action](github-action.md).
