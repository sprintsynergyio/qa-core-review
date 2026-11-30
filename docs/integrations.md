# Agent and tool integrations

qa-core-review can check tests while an AI agent writes them. This page has the steps for each agent and tool. The hooks go through the same language adapters as `qa-core-review review`, so they work for test files in every supported language.

## Claude Code

Claude Code docs last checked: 2026-11-30 (hooks reference at https://code.claude.com/docs/en/hooks, slash commands and skills at https://code.claude.com/docs/en/slash-commands).

`qa-core-review init --claude` sets up three things in your project:

- Two hooks in `.claude/settings.json`. After Claude writes or edits a test file, the post-edit hook reviews that file. When Claude finishes a turn, the Stop hook reviews every test file that changed since the last commit.
- The `/qa-review` command in `.claude/commands/qa-review.md`.
- The `qa-core-review` skill in `.claude/skills/qa-core-review/SKILL.md`, which tells Claude how to review and fix tests without deleting them or weakening assertions.

### Set it up

1. Install the tool. In a project with a `package.json`: `npm install --save-dev qa-core-review`. In any other project (Python, Java and so on), install the binary and make sure `qa-core-review --version` prints a version.
2. In the project folder, run `qa-core-review init --claude` (or `npx qa-core-review init --claude`). A real run (2026-11-30, in a folder whose `package.json` lists qa-core-review):

   ```
   $ qa-core-review init --claude
   The hooks run `npx --no-install qa-core-review`: package.json lists qa-core-review in devDependencies.
   Wrote .claude/settings.json
   Added the PostToolUse hook to .claude/settings.json: npx --no-install qa-core-review hook claude-post-edit
   Added the Stop hook to .claude/settings.json: npx --no-install qa-core-review hook claude-stop
   Wrote .claude/commands/qa-review.md
   Wrote .claude/skills/qa-core-review/SKILL.md
   ```

   The first line says which command the hooks run. It is `npx --no-install qa-core-review` when the project's `package.json` lists qa-core-review (or it is in `node_modules`), and `qa-core-review`, the binary on PATH, otherwise.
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

Running `init --claude` again is safe: it adds no hook that is already there (with or without `npx`) and says "Nothing to do". `--force` replaces only the command and the skill files with the versions of the installed tool. It never changes or removes a hook in `.claude/settings.json`. If `.claude/settings.json` is not valid JSON, `init` changes nothing, exits 2 and says why.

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

If a hook runs into a problem of its own (bad input, an invalid config, a bug), it prints one line to stderr and exits 0, so the tool never blocks your agent.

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
2. In `.claude/settings.json`, set the `timeout` of the `hook claude-stop` entry to `3600` (one hour). `init --claude` writes `120`, which is enough for `"report"` but not for a person: Claude Code stops a hook that runs past its timeout and throws its output away, so a review that takes longer sends nothing to Claude.
3. When Claude finishes a turn that changed test files, your browser opens the review page. Approve or reject each test, add comments, then click **Finish**.
4. With changes requested, Claude gets the feedback prompt (also saved in `.qa-core/review/feedback.md`) and goes on to fix the tests. When Claude stops again, the hook sees `stop_hook_active` and lets it stop, so you review once per turn. With approved, Claude stops.

Good to know:

- Claude Code does not show what a Stop hook prints on stderr, and that is where the address of the page goes. If no browser opens (for example on a machine with no desktop), use `qa-core-review ui --diff HEAD --gate` in a terminal instead, or `/qa-review ui`.
- `"ui": { "open": false }` in the config keeps the browser closed. The page then has to be opened by hand from the address in the Claude Code debug log, so this is for tests and scripts.
- If the page is closed before Finish (Ctrl+C, the hook timeout, or 2 hours with no request), nothing is sent to Claude and Claude stops. Your decisions are kept in `.qa-core/review/session.json` for the next run.

### The /qa-review command

Type `/qa-review` in Claude Code to ask Claude to run the review on the changed tests and fix every error and warning. `/qa-review deep` also asks Claude to do the deep review of `--llm claude-code` itself (nothing is sent anywhere by the tool), which covers files in languages that have no static rules yet. `/qa-review ui` asks Claude to open the review page and apply your feedback.

### Notes from the Claude Code docs

- Hook timeouts are in seconds. Claude Code stops a command hook after 600 seconds when no `timeout` is set.
- The docs list `Write` and `Edit` as the file tools. The matcher also names `MultiEdit`, so older versions of Claude Code that still have that tool are covered. A name that does not exist does no harm in the matcher.
- Claude Code ends a turn after 8 Stop hook blocks in a row, whatever the hooks say.

## Cursor

To be written in Milestone 20 (`init --cursor`).

## Codex

To be written in Milestone 20 (`init --codex`).

## Git pre-commit

See [CI and pre-commit](ci.md#the-pre-commit-framework) for `qa-core-review init --pre-commit`, Husky and Lefthook. The numbered steps move here in Milestone 20.

## CI

See [CI and pre-commit](ci.md) for the templates of `qa-core-review init --ci <provider>` and the GitHub Action. The numbered steps move here in Milestone 20.
