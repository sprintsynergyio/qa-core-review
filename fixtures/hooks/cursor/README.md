# Cursor and Codex hook input

The JSON objects that the agents write to the stdin of a command hook, in the shape of the
Cursor hooks docs (https://cursor.com/docs/agent/hooks) and the Codex hooks docs
(https://learn.chatgpt.com/docs/hooks), both checked 2026-11-30. The tests in
`tests/cursor-codex.test.mjs` replace `__ROOT__` and `__HOME__` with paths of a temp project
before they hand a file to the hook.

- `cursor/stop.json`: the Cursor `stop` event when the agent loop completed.
- `cursor/stop-aborted.json`: the same event when the user stopped the agent.
- `codex/stop.json`: the Codex `Stop` event, which `hook claude-stop` reads.
- `codex/stop-active.json`: the Codex `Stop` event while the turn already continues because of a Stop hook.
