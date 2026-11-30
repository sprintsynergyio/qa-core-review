# Claude Code hook input

The JSON objects that Claude Code writes to the stdin of a command hook, in the shape of the
hooks reference at https://code.claude.com/docs/en/hooks (checked 2026-11-30). The tests in
`tests/claude-hooks.test.mjs` replace `__ROOT__`, `__FILE__` and `__HOME__` with paths of a
temp project before they hand a file to the hook.

- `post-tool-use-write.json`: PostToolUse after the Write tool made a file.
- `post-tool-use-edit.json`: PostToolUse after the Edit tool changed a file.
- `stop.json`: Stop when Claude finishes a turn.
- `stop-active.json`: Stop while Claude already continues because of a Stop hook.
