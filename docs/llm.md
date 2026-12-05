# LLM deep review

The static rules find tests that check nothing by reading their structure. The LLM deep review adds what only a reader can say: this assertion checks the wrong thing, this case is missing. It is optional and off by default. It works on every language, and it is the only review for a file in a language that has no static rules yet.

Read [privacy.md](privacy.md) first if your code must not leave your machine.

Beta: the `anthropic` and `openai` modes are tested against recorded replies from local stand-in servers, not yet against a live provider.

## The modes

| Mode | Key | What happens |
| --- | --- | --- |
| `off` (default) | none | Static rules only. No network call. |
| `claude-code` | none | No network call. The tool writes `.qa-core/review/llm-prompt.md`, and the Claude Code session that is running reads it and does the review itself. |
| `anthropic` | `ANTHROPIC_API_KEY` | The reviewed test files are sent to the Anthropic Messages API, one request per file. |
| `openai` | `OPENAI_API_KEY` | The reviewed test files are sent to the OpenAI Chat Completions API, one request per file. |

Set the mode with `--llm <mode>` or with `"llm": { "mode": "..." }` in the config. The flag wins.

## With Claude Code and no key

1. Run `qa-core-review --llm claude-code` (add `--diff main` to review only what your branch changed).
2. Expected last line on stderr: `the prompt for the deep review is in .qa-core/review/llm-prompt.md. Nothing was sent.`
3. In Claude Code, ask: "Read .qa-core/review/llm-prompt.md and do the review it describes."

## With your own key

1. Put the key in the environment. It is read from there and from nowhere else:
   ```
   export ANTHROPIC_API_KEY=...
   ```
2. Run the review:
   ```
   qa-core-review --llm anthropic
   ```
3. The tool runs the static rules, then prints what it would send and asks:
   ```
   qa-core-review: LLM review (anthropic, model claude-sonnet-5-5): 4 files, 1936 characters, to api.anthropic.com, with 22 values redacted:
     tests/cart.test.ts (549 characters)
     spec/CartSpec.scala (395 characters)
     src/test/java/shop/LoginTest.java (486 characters)
     tests/test_login.py (506 characters)
   Send 4 files to api.anthropic.com? (y/N)
   ```
4. Answer `y`. Any other answer sends nothing, and you get the static report.

In CI, or anywhere with no terminal, the tool cannot ask. There you must agree up front with `--yes-send-code` or `QA_CORE_REVIEW_SEND_CODE=1`. Without one of them the run stops with exit code 2 before any file is read.

To use another model than the default, name it: `--llm-model <id>`, or `"llm": { "model": "<id>" }` in the config.

## What you get

- **`QCR-L001`**: a problem in a test, with the line, what is wrong and a fix in the language of the file. It belongs to the test on that line and counts for its verdict.
- **`QCR-L002`**: a case that is not tested, with the exact input and the result to expect.
- **`QCR-L000`**: the review of one file did not run, and why. See [rules.md](rules.md#qcr-l000) for each reason.
- **Tests in languages with no static rules.** For such a file the model also says where each test starts and ends. Those become the tests of the file in the report, each with its own verdict, and `QCR-X003` is no longer reported for the file.
- **Disagreements.** The model sees the static findings of the file and is told not to repeat them. Where it disagrees with one, the reason is in `llm.disagreements` of `report.json`. A disagreement never removes a finding.

`report.json` also says what was sent: `mode.llm`, and `llm.model` and `llm.files`.

## It cannot break your build

- A finding of the model is at most a warning. With the default `--fail-on error` the exit code of a run is the same with and without the LLM. Set `llm.allowErrors: true` if you want the model to be able to fail a run.
- The model can be wrong and it can answer differently on the next run. Its findings have the confidence `medium`, and the id of a finding is not stable from run to run.
- A timeout, an HTTP error, a dead connection or a reply that is not valid JSON never fails the run. The file gets `QCR-L000` (info) and the static result stands. A reply that is not valid JSON for the schema is asked for once more first.

## Settings

All under `"llm"` in the config:

| Key | Default | What it does |
| --- | --- | --- |
| `mode` | `"off"` | `off`, `anthropic`, `openai` or `claude-code`. |
| `model` | `null` | The model to ask. `null` means the default of the provider. `--llm-model` wins. |
| `includeSubject` | `false` | Also send the module under test of a test file, when it can be found from the import path. |
| `includeLlmOnlyFiles` | `true` | Include files in languages with no static rules. |
| `allowErrors` | `false` | Keep the severity `error` when the model says so. |
| `maxFilesPerRun` | `20` | At most this many files. Files with a static error go first, then files with no static rules, then the rest. |
| `maxCharsPerFile` | `40000` | A longer file is not sent and gets `QCR-L000`. |
| `redact` | `true` | Take secrets out before sending. See [privacy.md](privacy.md#redaction). |
| `timeoutMs` | `60000` | How long to wait for one reply. |

The three rules can be set like any other: `"rules": { "QCR-L002": "off" }`, `--disable QCR-L001`.

Default models (checked against both providers' model pages on 2026-11-30): `anthropic` uses `claude-sonnet-5-5`, `openai` uses `gpt-6.2-sol`. Both are the middle tier of their provider, for speed and cost. Name a larger model with `--llm-model` for a deeper review.

## Proxies

`ANTHROPIC_BASE_URL` and `OPENAI_BASE_URL` send the requests somewhere else, for example to a gateway of your company.

- `ANTHROPIC_BASE_URL` is the part before `/v1/messages`. Default: `https://api.anthropic.com`.
- `OPENAI_BASE_URL` is the part before `/chat/completions`, so it ends in `/v1`. Default: `https://api.openai.com/v1`.
- The URL must be `https://`. Plain `http://` is taken for `localhost`, `127.0.0.1` and `[::1]` only, because each request carries your key and your code.

The host you are asked about in the consent question is the host of this URL.
