# Privacy

qa-core-review reads your test files on your machine. It has no account, no telemetry and no hosted service. This page says exactly when anything can leave the machine, and what is taken out of a file first.

## The static review sends nothing

The default mode is `off`: static rules only. In this mode the tool makes no network request at all. It does not check for updates and it does not report usage.

## LLM modes

The LLM deep review is always opt-in. You turn it on with `--llm <mode>` or with `llm.mode` in the config.

| Mode | Does the tool make a network call? | What happens |
| --- | --- | --- |
| `off` (default) | No | Static rules only. |
| `claude-code` | No | The tool writes `.qa-core/review/llm-prompt.md`. The Claude Code session that is running reads that file and does the deep review itself. |
| `anthropic` | Yes, to `api.anthropic.com` | The reviewed test files are sent, one request per file, with your own key. |
| `openai` | Yes, to `api.openai.com` | The same, to OpenAI. |

A test proves the "No" in the first two rows: it runs a full review over TypeScript, Python, Java and Scala files in a process where `fetch`, `http`, `https` and raw sockets all throw, and checks that nothing tried to use them.

In `claude-code` mode the prompt file stays on your disk. What your Claude Code session then sends to its model is under the settings of that session, not of this tool. That is why the prompt file is redacted in the same way as a prompt for any other model.

## Before anything is sent

In `anthropic` and `openai` mode nothing leaves the machine until you agree:

1. The tool first prints which files it would send, how many characters each has, how many values were redacted, and the host.
2. On a terminal it then asks `Send N files to <host>? (y/N)`. Only `y` or `yes` sends. Any other answer sends nothing, and you get the static report.
3. With no terminal (CI, a hook, a pipe) it cannot ask. The run stops with exit code 2 before any file is read, unless you agreed up front with `--yes-send-code` or `QA_CORE_REVIEW_SEND_CODE=1`.

The host is `api.anthropic.com` or `api.openai.com`, or the host of `ANTHROPIC_BASE_URL` or `OPENAI_BASE_URL` when you set one. Such a URL must be `https://`. Plain `http://` is taken for this machine only.

What the provider does with what it receives is under your agreement with that provider, not under this tool.

## Your key

- The key is read from `ANTHROPIC_API_KEY` or `OPENAI_API_KEY` in the environment. There is no flag for it and no config key, so it cannot end up in a config file or in your shell history through this tool.
- It is sent in one request header, to the host above, and nowhere else.
- It is never printed and never written to a report or to the prompt file. If a provider repeats the key in an error message, it is replaced with `***` before the message is shown.

## Which files take part

Only the test files of the run, in this order: files with a static error, then files in a language that has no static rules, then the rest.

- At most `llm.maxFilesPerRun` files (default 20). The rest are named in a notice.
- A file with more than `llm.maxCharsPerFile` characters (default 40,000) is left out and gets the info finding `QCR-L000`.
- `llm.includeLlmOnlyFiles: false` leaves out the files that have no static rules.
- `llm.includeSubject: true` adds the module under test of a test file, when the tool can find it from the import path. It is off by default.

Never included, whatever a test imports: `.env` files, config files (`*.json`, `*.yaml`, `*.toml`, `*.ini`, `*.properties`, `*.config.js` and the like), manifests and lock files, key and certificate files, and any file outside the project root.

## Redaction

Redaction is on by default (`llm.redact`). Before a file goes into a prompt, these are replaced with `<redacted>`:

1. The string given to a name that matches `pass`, `password`, `secret`, `token`, `api_key` (also `apiKey`, `api-key`), `auth`, `bearer`, `cookie` or `session`, in any letter case. For TypeScript, JavaScript, Python and Java the tool finds these with the syntax tree, so it also sees a string over several lines, a string put together with `+`, a default value of a parameter, a keyword argument, and every string inside an object or a list that is given to such a name. For every other language it reads the forms `name = "value"`, `name: "value"`, `name => "value"`, `name -> "value"` and `"name": "value"`, and strings in triple quotes.
2. Text with the shape of a secret, wherever it stands: a JSON Web Token, an AWS access key id (`AKIA` and 16 characters), a token that starts with `sk-`, `ghp_`, `github_pat_`, `xoxb-` or `xoxp-`, a private key block, the token after `Bearer` or `Basic`, and an email address.

No line is added or removed, so a line number in the prompt is the line number in your file.

Example, a Python test file before and after:

```python
API_TOKEN = "ghp_..."
response = requests.post(url, json={"user": "ana", "password": "hunter2"})
```

```python
API_TOKEN = "<redacted>"
response = requests.post(url, json={"user": "ana", "password": "<redacted>"})
```

What redaction does not do:

- It does not know a secret that sits under a neutral name and has no known shape, such as `const value = "hunter2"`. Keep real secrets out of test code.
- It replaces more than secrets. `Session session = login("ana")` in Java loses the string `"ana"`, because the name `session` matches. The review of that line is then a little less exact. This side is chosen on purpose.
- `llm.redact: false` turns it off. Then the files are used as they are.

## Report files

The reports in `.qa-core/review/` hold findings, file paths, line numbers and short pieces of your test code (the evidence of a finding, at most 200 characters). They stay on your disk unless you upload them yourself, for example as a CI artifact.
