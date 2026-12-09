# Config

qa-core-review needs no config. Every key has a default, and the defaults review every test file the adapters find. Add a config file only to change something.

## Where the config is found

The first match wins, in each folder from the project root (`--root`, default the current folder) up to the root of the git repository:

1. `qa-core-review.config.json`
2. `qa-core-review.config.yaml`
3. `qa-core-review.config.yml`
4. `.qa-core-review.json`
5. `.qa-core-review.yaml`
6. A `"qa-core-review"` key in `package.json`

Outside a git repository only the project root is searched. `--config <file>` names the file and skips the search.

The config is JSON or YAML, so loading it never runs code. YAML anchors work. YAML custom tags are refused. The file is checked against [schemas/config.schema.json](../schemas/config.schema.json), and a problem stops the run with exit code 2, the file, the JSON pointer of each bad value and what is wrong with it. A real run (2026-11-30) with a config that has a text for `maxMs` and a key that does not exist:

```text
$ npx qa-core-review
qa-core-review: Invalid config: qa-core-review.config.json
  /rules/QCR-W001/maxMs: must be a number
  /foo: unknown key "foo"
```

A flag on the command line wins over the same setting in the config. API keys are never read from the config, only from environment variables (see [privacy.md](privacy.md)).

## Write one

`qa-core-review init --config json` (or `init --config yaml`) writes a config with every key at its default, so you can change what you need and delete the rest. `init` with no flag does the same as `--config json`. It does not replace a config that is there unless you add `--force`.

## Every key with its default

This is the file `qa-core-review init --config json` wrote on 2026-11-30:

```json
{
  "$schema": "https://raw.githubusercontent.com/sprintsynergyio/qa-core-review/main/schemas/config.schema.json",
  "include": null,
  "exclude": [
    "**/node_modules/**",
    "**/dist/**",
    "**/build/**",
    "**/target/**",
    "**/out/**",
    "**/bin/**",
    "**/obj/**",
    "**/coverage/**",
    "**/.venv/**",
    "**/venv/**",
    "**/__pycache__/**",
    "**/.gradle/**",
    "**/vendor/**",
    "**/.qa-core/**",
    "**/*.d.ts"
  ],
  "languages": "auto",
  "framework": "auto",
  "projects": [],
  "generic": [],
  "failOn": "error",
  "testIdAttribute": "data-testid",
  "assertionHelpers": [],
  "suppressions": [],
  "rules": {
    "QCR-W001": {
      "severity": "warn",
      "maxMs": 0
    },
    "QCR-S001": {
      "severity": "warn",
      "allowPatterns": []
    },
    "QCR-M001": {
      "subjectMap": {}
    },
    "QCR-C001": {
      "restoreMocksConfigured": false
    },
    "QCR-N001": {
      "severity": "info"
    }
  },
  "adapters": {
    "js": {},
    "python": {},
    "java": {}
  },
  "llm": {
    "mode": "off",
    "model": null,
    "includeSubject": false,
    "includeLlmOnlyFiles": true,
    "allowErrors": false,
    "maxFilesPerRun": 20,
    "maxCharsPerFile": 40000,
    "redact": true,
    "timeoutMs": 60000
  },
  "claude": {
    "stopGate": "report"
  },
  "ui": {
    "port": 0,
    "open": true
  },
  "output": {
    "dir": ".qa-core/review",
    "formats": [
      "pretty"
    ]
  }
}
```

`init --config yaml` writes the same keys and values as YAML, with a comment line on top.

### Which files are reviewed

| Key | Default | What it does |
| --- | --- | --- |
| `include` | `null` | Globs of the test files to review. `null` means the default globs of every detected adapter (see [adapters.md](adapters.md#which-files-are-test-files)). A list replaces the defaults of every adapter. |
| `exclude` | the list above | Globs of files that are never reviewed. A list in your config replaces the default list, so keep the entries you still need. |
| `languages` | `"auto"` | `"auto"`, or a list of languages to review, such as `["typescript", "python"]`. Files in other languages are left out. The values are `javascript`, `typescript`, `python`, `java`, `csharp`, `go`, `ruby`, `kotlin`, `php`, `robot`, `gherkin`, `jmeter`, `postman` and `generic`. k6 scripts are `javascript` or `typescript`. Same as `--language`. |
| `framework` | `"auto"` | `"auto"`, or one runner to use for every reviewed file, such as `"pytest"` or `"junit5"`. For a repo with one framework and an odd layout. Same as `--framework`. |
| `projects` | `[]` | Entries `{ path, language?, runner?, libraries?, include?, exclude? }` that override detection for the files under `path`. See [adapters.md](adapters.md#config-overrides). |
| `generic` | `[]` | Entries `{ glob, language, framework?, patterns? }` for Tier 3 files, with optional line patterns that switch on four rules. See [languages.md](languages.md#line-patterns-a-few-static-checks-for-a-tier-3-language). |

All globs are relative to the project root and use `/`, on every OS. They support `**`, `*`, `?` and `{a,b}`.

### Findings and the exit code

| Key | Default | What it does |
| --- | --- | --- |
| `failOn` | `"error"` | `error`, `warn`, `info` or `never`. The run exits 1 when an unsuppressed finding is at or above this level. Same as `--fail-on`. |
| `testIdAttribute` | `"data-testid"` | Your own test id attribute. A selector on it counts as a test id for `QCR-S001`. |
| `assertionHelpers` | `[]` | Names of your own functions that check something, such as `["verifyCart", "expectLoggedIn"]`. A call to one counts as an assertion. Helpers in your project that hold an assertion are found by themselves; list only the ones the tool cannot see. |
| `suppressions` | `[]` | Entries `{ file, rules, test?, reason }` that turn rules off for some files or one test. `reason` is required. See [rules.md](rules.md#suppressing-a-finding). |
| `rules` | see above | Per rule: `"off"`, a severity (`"error"`, `"warn"`, `"info"`), or an object with `severity`, `languages` and the options of that rule. See below. |

### Accepting findings that are already there

A baseline file lists the findings you accept for now, so you can turn the review on in a suite with known problems and still fail on every new finding. Write it once and commit it:

```bash
qa-core-review baseline update          # record every current finding in qa-core-review.baseline.json
qa-core-review                          # uses the file by itself: only a new finding fails
qa-core-review baseline prune           # later: drop entries for findings that are fixed
```

`review`, `ui`, `comment` and the Claude Code and Cursor hooks use `qa-core-review.baseline.json` in the project root whenever it exists. `--baseline <file>` uses another file, and `--no-baseline` uses none. There is no config key for it. A file given with `--baseline` that is missing, or a baseline file that is not valid, stops the review with exit code 2. The hooks print one line and do not block the agent.

A finding in the file:

- stays in `report.json` with `"baselined": true`, and is counted in `summary.baselined`, not in the errors, warnings or infos;
- does not change the verdict of its test, the exit code or the hooks. A test whose only finding is accepted shows `pass`, with a tag: `pass  tests/test_cart.py:4  test_total  (baselined: QCR-A001)`;
- is counted on one line under the summary (`19 findings accepted by qa-core-review.baseline.json.`), listed in a folded block of the Markdown report and the PR comment, shown folded under its test on the review page, and kept in SARIF with an external suppression. JUnit leaves it out.

`update` reviews every test file with the static rules and replaces the file. `prune` only removes entries; a new finding stays new until you run `update`. Both review the whole project, so they take no paths and no `--diff`, `--staged`, `--rules`, `--disable`, `--language`, `--framework` or `--llm`. They never apply the baseline to themselves.

How a finding is matched: only by its `id`, a fingerprint of the rule, the file, the full test title and the evidence. It has no line number, so a finding stays accepted when lines move. It becomes new again when you rename its file or its test, when its evidence changes, or when a later version of the tool words a rule's evidence differently; run `baseline update` after such a change if you still accept it. The same finding written again in one test (a third identical sleep) is new. The other fields of an entry, `ruleId`, `file`, `test` and `evidence`, are not used to match. They are there so the file can be read in a code review.

### Rules

Each entry under `rules` is keyed by the rule id:

```json
{
  "rules": {
    "QCR-A004": "off",
    "QCR-A002": "warn",
    "QCR-A001": { "severity": "warn", "languages": ["typescript"] }
  }
}
```

- `"off"` turns the rule off. Same as `--disable QCR-A004`.
- A severity sets the level of the rule. A case that a rule reports at a level of its own keeps that level; see [rules.md](rules.md#settings-every-rule-has).
- `languages` limits the rule to those languages.
- An entry for a rule id the tool does not know is not an error. The entry is ignored, the run goes on, and a warning that names the id goes to stderr, so a typo does not go unnoticed. A real run (2026-11-30, version 0.1.0, in a copy of `example-project`) with `"QCR-W009": "off"` under `rules`, a rule id that does not exist:

```text
$ npx qa-core-review saucedemo-ts/tests/ai-written.spec.ts --quiet
qa-core-review: warning: qa-core-review.config.json: unknown rule id "QCR-W009" under "rules" is ignored
Summary: 1 pass, 0 review, 1 fail. 3 errors, 1 warning, 1 info. 0 suppressed.
```

The rule options:

| Option | Default | What it does |
| --- | --- | --- |
| `QCR-W001` `maxMs` | `0` | A sleep of this many milliseconds or fewer is not reported. See [rules.md](rules.md#qcr-w001). |
| `QCR-S001` `allowPatterns` | `[]` | Regular expressions. A selector whose text matches one is not reported. See [rules.md](rules.md#qcr-s001). |
| `QCR-M001` `subjectMap` | `{}` | For test files whose name does not match the module they test: a glob for the test files, and the module as they import it. See [rules.md](rules.md#qcr-m001). |
| `QCR-C001` `restoreMocksConfigured` | `false` | Set it to `true` when your Jest or Vitest config has `restoreMocks: true`, so spies with no restore are not reported. See [rules.md](rules.md#qcr-c001). |

### Adapters

| Key | Default | What it does |
| --- | --- | --- |
| `adapters.js`, `adapters.python`, `adapters.java` | `{}` | Options of one adapter. No adapter of this version has options, so leave these empty. |

### LLM deep review

All off unless you turn the review on. The details are in [llm.md](llm.md) and [privacy.md](privacy.md).

| Key | Default | What it does |
| --- | --- | --- |
| `llm.mode` | `"off"` | `off`, `claude-code`, `anthropic` or `openai`. Same as `--llm`. |
| `llm.model` | `null` | The model to ask. `null` means the default of the provider. Same as `--llm-model`. |
| `llm.includeSubject` | `false` | Also send the module under test of a test file, when it can be found from the import path. |
| `llm.includeLlmOnlyFiles` | `true` | Include files in languages with no static rules. |
| `llm.allowErrors` | `false` | Keep the severity `error` when the model says so. Without it a model finding is at most a warning. |
| `llm.maxFilesPerRun` | `20` | At most this many files per run. |
| `llm.maxCharsPerFile` | `40000` | A longer file is not sent and gets `QCR-L000`. |
| `llm.redact` | `true` | Replace secrets with `<redacted>` before sending. |
| `llm.timeoutMs` | `60000` | How long to wait for one reply, in milliseconds. |

### Agents, the review page and reports

| Key | Default | What it does |
| --- | --- | --- |
| `claude.stopGate` | `"report"` | What the Claude Code (and Codex) Stop hook does: `"report"` sends the error findings back to the agent, `"ui"` opens the review page and waits for your decisions, `"off"` does nothing. See [integrations.md](integrations.md#the-stop-gate-setting). |
| `ui.port` | `0` | The port of the review page. `0` means a free port picked at random. Same as `--port`. |
| `ui.open` | `true` | Open the browser. `false` prints the address instead. Same as `--no-open`. |
| `output.dir` | `".qa-core/review"` | The folder for the reports. Same as `--output`. |
| `output.formats` | `["pretty"]` | Any of `pretty`, `json`, `sarif`, `markdown`, `junit`. `report.json` is always written. Same as `--format`. |

## The same in YAML

A config for a repo with a TypeScript front end, a Java service and Scala tests:

```yaml
failOn: error
languages: [typescript, python, java]
projects:
  - path: services/payments
    language: java
    runner: testng
    libraries: [restassured]
generic:
  - glob: "modules/**/src/test/scala/**/*Spec.scala"
    language: scala
    framework: scalatest
    patterns:
      testPattern: '^\s*(it|test)\s*\(\s*"'
      assertionPattern: '\b(assert|should|must)\b'
      sleepPattern: 'Thread\.sleep\('
suppressions:
  - file: "legacy/**/*.py"
    rules: [QCR-W001]
    reason: Legacy suite, tracked for rewrite
rules:
  QCR-S001: { allowPatterns: ["^#app-root"] }
```

In YAML, write a regular expression in single quotes, so a backslash stays one backslash. In JSON every backslash is written twice (`"Thread\\.sleep\\("`).

## In package.json

For a Node project that keeps its tool settings in `package.json`:

```json
{
  "name": "shop-tests",
  "qa-core-review": {
    "failOn": "warn",
    "rules": { "QCR-N001": "off" }
  }
}
```

A config file in the same folder wins over the `package.json` key.
