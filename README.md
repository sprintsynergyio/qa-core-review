<h1 align="center">qa-core-review</h1>

<p align="center">
  <strong>Review AI-written tests before merge, in any language. Finds tests that stay green while checking nothing, and sends your feedback back to the agent.</strong>
</p>

<p align="center">
  <a href="https://github.com/sprintsynergyio/qa-core-review/actions/workflows/ci.yml"><img src="https://github.com/sprintsynergyio/qa-core-review/actions/workflows/ci.yml/badge.svg" alt="CI" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue.svg" alt="MIT license" /></a>
  <a href="https://x.com/sprintsynergyhq"><img src="https://img.shields.io/badge/X-@sprintsynergyhq-000000" alt="Follow on X" /></a>
</p>

<p align="center">
  <a href="#quick-start">Quick start</a> · <a href="#supported-languages">Languages</a> · <a href="#what-it-checks">Rules</a> · <a href="#the-review-page">Review page</a> · <a href="#use-with-claude-code-cursor-and-codex">Agents</a> · <a href="#ci">CI</a> · <a href="#config">Config</a> · <a href="#llm-deep-review-and-privacy">LLM and privacy</a>
</p>

<p align="center">
  Daily notes on Playwright testing and AI-written test suites: <a href="https://x.com/sprintsynergyhq">@sprintsynergyhq</a>
</p>
<!-- Demo GIF: docs/images/demo.gif goes here once it is recorded from docs/demo.tape (see scripts/record-demo.mjs). Use a real recording only. -->

---

Works with Claude Code (Cursor and Codex setup in beta). Static rules for JS/TS, Python and Java (Playwright, Cypress, Jest, Vitest, Mocha, WebdriverIO, pytest, unittest, Selenium, JUnit, TestNG, RestAssured), and since v0.2.0 for C#/.NET, Go, Ruby, Kotlin, PHP, Robot Framework, Gherkin/Cucumber, k6, JMeter and Postman/Newman collections. LLM review for any other language. No LLM or API key needed for static review.

AI coding agents write a large share of test code now, and many of those tests pass while proving nothing: `expect(true).toBe(true)`, `assert badge` on an element that always exists, a `time.sleep(2)` in place of a wait, an assertion inside a `try` block that swallows the failure, a mock of the very code under test. qa-core-review reads the tests, without running them, and flags these before they are merged. You then approve or reject each test on a local review page, and your decisions go back to the agent as a prompt it can act on.

- **Any language.** Language adapters turn test files into one shared model, and the rules run on that model. JS/TS, Python and Java (Tier 1) and C#/.NET, Go, Ruby, Kotlin, PHP, Robot Framework, Gherkin/Cucumber, k6, JMeter and Postman collections (Tier 2) get full static rules. Any other test file is still listed, and gets an LLM review when you turn it on.
- **Nothing to install for the language.** Parsing is done in process with tree-sitter grammars compiled to WebAssembly. It never runs Python, a JDK or your build.
- **Offline and deterministic by default.** Static review sends nothing anywhere. The same input gives the same output.
- **A human in the loop.** The review page shows each test with its findings inline. Approve, reject or comment, then copy the feedback prompt into your agent.

## Quick start

In the root of any project, with Node 22.6 or later:

```bash
npx qa-core-review        # review every test file it finds
npx qa-core-review ui     # review, then open the review page in your browser
```

`npx qa-core-review --diff origin/main` reviews only the tests your branch changed. `npx qa-core-review --help` lists every command.

No Node on the machine? Use the standalone binary or the Docker image. Both run the same code and write the same `report.json`. They are published with each release, starting with 0.1.0:

- Binary for Linux, macOS and Windows, from [GitHub Releases](https://github.com/sprintsynergyio/qa-core-review/releases). Install steps with checksum checks: [docs/binary.md](docs/binary.md).
- Docker: `docker run --rm -v "$PWD:/src" ghcr.io/sprintsynergyio/qa-core-review:0.2.0`. Details: [docs/docker.md](docs/docker.md).

## Example output

From the [example projects](example-project/README.md) in this repo, which hold small TypeScript, Python and Java suites written the way an AI assistant often writes them. Three files, three languages:

```text
$ cd example-project
$ npx qa-core-review saucedemo-ts/tests/ai-written.spec.ts python/tests/test_checkout.py java/src/test/java/shop/CheckoutIT.java
qa-core-review 0.2.0 · 3 files · 11 tests · static rules · Java, Python, TypeScript

fail  java/src/test/java/shop/CheckoutIT.java:27  CheckoutIT > checkoutShowsTheTotal
  QCR-W001  warn   32:9  Hard wait of 2000 ms.
    Evidence: Thread.sleep(2000)
    Fix: Wait for a condition instead: new WebDriverWait(driver, timeout).until(...) in Selenium, an assertThat(locator) check in Playwright, or Awaitility. For timing failures that come and go, see qa-core-flaky.
  QCR-S001  warn   29:28  XPath depends on layout: /html/body/div/div/div/div[2]/div/div/div/div[1]/div[2]/div[2]/button.
    Evidence: By.xpath("/html/body/div/div/div/div[2]/div/div/div/div[1]/div[2]/div[2]/button")
    Fix: Prefer role, label or test id selectors. For Playwright suites, qa-core-heal can repair many broken locators at once.
  QCR-E001  error  33:9  This catch block catches the assertion failure and hides it.
    Evidence: assertEquals("Total: $32.39", driver.findElement(By.className("summary_total_label")).getText())
    Fix: Take the assertion out of the try block, or throw the error again in the catch block. To go on after a failed check, use soft assertions (AssertJ SoftAssertions, TestNG SoftAssert).

...

fail  python/tests/test_checkout.py:26  test_cart_has_an_item
  QCR-A003  error  30:5  This checks only that a locator or element object exists, and it always does. It says nothing about the page.
    Evidence: assert badge
    Fix: Check what the element shows or does, for example that it is visible or has the right text.

fail  saucedemo-ts/tests/ai-written.spec.ts:11  SauceDemo shopping flow > user can add a product to the cart
  QCR-A003  error  16:5  This checks only that a locator or element object exists, and it always does. It says nothing about the page.
    Evidence: expect(firstProduct).toBeTruthy()
    Fix: Check what the element shows or does, for example that it is visible or has the right text.
  QCR-A003  error  20:5  This checks only that a locator or element object exists, and it always does. It says nothing about the page.
    Evidence: expect(cartBadge).toBeTruthy()
    Fix: Check what the element shows or does, for example that it is visible or has the right text.
  QCR-W001  warn   13:11  Hard wait of 3000 ms.
    Evidence: page.waitForTimeout(3000)
    Fix: Wait for a condition instead: a web-first assertion, an explicit wait (WebDriverWait, waitForResponse) or a polling helper. For timing failures that come and go, see qa-core-flaky.
  QCR-S001  warn   15:26  Selector picks an element by its position in the page: #inventory_container > div > div:nth-child(1) button.
    Evidence: page.locator('#inventory_container > div > div:nth-child(1) button')
    Fix: Prefer role, label or test id selectors. For Playwright suites, qa-core-heal can repair many broken locators at once.
  QCR-F001  error  11:3  This test is focused, so the runner skips every other test.
    Evidence: user can add a product to the cart
    Fix: Remove the focus before you commit. To stop it from coming back, let CI refuse focused tests (Playwright forbidOnly, Mocha --forbid-only).

review  java/src/test/java/shop/CheckoutIT.java:47  CheckoutIT > taxIsShownWhenThereIsOne
  QCR-A004  warn   51:13  The only assertion of this test is inside a condition, a loop or a callback, so the test can pass with zero checks.
    Evidence: assertEquals("Tax: $2.40", tax.get(0).getText())
    Fix: Assert without the condition, or first check that there is something to check: for example the length of the list before the loop.

...

Summary: 3 pass, 3 review, 5 fail. 7 errors, 12 warnings, 1 info. 0 suppressed.
By language: Java 4 tests, Python 5 tests, TypeScript 2 tests.
Reports: .qa-core/review/report.json
```

Copied from a real run on 2026-12-09, in a copy of `example-project`, with the npm package 0.2.0 packed from this repo before its release. The two `...` lines each stand for test blocks left out to keep this short; the summary is that of the whole run. Exit code was 1, because there are error findings.

Each test gets a verdict: **fail** (at least one error finding), **review** (warnings only) or **pass**. Findings about a whole file, such as a browser that is never closed, are listed after the tests. Every run writes `.qa-core/review/report.json`; `--format sarif,markdown,junit` adds the other formats.

A Python example with `--diff`: after a commit, an AI assistant appends a test to `tests/test_cart.py`, and only that test is reviewed:

```text
$ npx qa-core-review --diff HEAD
qa-core-review 0.2.0 · changes since HEAD · 1 file · 1 test · static rules · Python

fail  tests/test_cart.py:54  test_clear_cart
  QCR-A002  error  58:5  This assertion checks a fixed value, so it gives the same result whatever the code does.
    Evidence: assert True
    Fix: Check a value that the code under test produced, against the value you expect.

Summary: 0 pass, 0 review, 1 fail. 1 error, 0 warnings, 0 info. 0 suppressed.
By language: Python 1 test.
Reports: .qa-core/review/report.json
```

Copied from a real run of version 0.2.0 on 2026-12-09, in a git copy of `example-project/python` with one new test. Exit code was 1.

When no test file changed, the output says so and what to run instead:

```text
$ npx qa-core-review --diff HEAD
qa-core-review 0.2.0 · changes since HEAD · 0 files · 0 tests · static rules

No test files changed since HEAD. Run qa-core-review without --diff to review all test files, or --diff HEAD~1 to include the last commit.

Summary: 0 pass, 0 review, 0 fail. 0 errors, 0 warnings, 0 info. 0 suppressed.
Reports: .qa-core/review/report.json
```

Copied from a real run of version 0.2.0 on 2026-12-09, in a git copy of `example-project/python` with nothing changed since the commit. Exit code was 0.

## Supported languages

| Tier | Status | Ships in | Languages and frameworks | Review type |
| --- | --- | --- | --- | --- |
| 1 | Supported | v0.1.0 | JS/TS: Playwright, Cypress, Jest, Vitest, Mocha, WebdriverIO. Python: pytest, unittest, Playwright for Python, Selenium. Java: JUnit 4, JUnit 5, TestNG, Selenium, RestAssured | Full static rules + optional LLM |
| 2 | Supported | v0.2.0 | C#/.NET: NUnit, xUnit, MSTest, Playwright for .NET. Go: `testing`, testify. Ruby: RSpec, Capybara. Robot Framework. Gherkin/Cucumber feature files plus step definitions. k6 and JMeter. Postman/Newman collections. Kotlin: JUnit 5, Kotest. PHP: PHPUnit | Full static rules + optional LLM |
| 3 | Listed | v0.1.0 | Anything else (Scala, Swift, Rust, Dart, Elixir, C++, shell test suites, and so on) through the generic adapter: file glob plus language hint | Listed in the report; LLM-only review when LLM mode is on; optional user-supplied line patterns for a few low-confidence static checks |

Every static rule runs on all three Tier 1 languages. Each Tier 2 language has its own static adapter, which runs the rules its language can express: Go has no selector vocabulary yet, Gherkin feature files take their checks from the step definitions they match (in JS/TS, Python, Java, Ruby or C#), and k6 and JMeter scripts get `QCR-K001`. Files of a Tier 2 language that its adapter does not read are handled as Tier 3: Ruby Minitest files, PHP specs outside the test folders (phpspec), and Kotlin scripts (`.kts`); Pest files and Codeception Cest classes are listed for the LLM review in the same way. The [support matrix](docs/rules.md#which-rules-run-on-which-language) is made from the code, and CI checks that it is current. How Tier 3 files are found, and how to give a Tier 3 language a few static checks with line patterns, is in [docs/languages.md](docs/languages.md).

## What it checks

| Id | Name | Default | Scope |
| --- | --- | --- | --- |
| [QCR-A001](docs/rules.md#qcr-a001) | no-assertion | error | universal |
| [QCR-A002](docs/rules.md#qcr-a002) | trivial-assertion | error | universal |
| [QCR-A003](docs/rules.md#qcr-a003) | cannot-fail-assertion | error | universal + framework sub-cases |
| [QCR-A004](docs/rules.md#qcr-a004) | conditional-assertion | warn | universal |
| [QCR-W001](docs/rules.md#qcr-w001) | hard-wait | warn | universal |
| [QCR-S001](docs/rules.md#qcr-s001) | brittle-selector | warn | UI frameworks |
| [QCR-E001](docs/rules.md#qcr-e001) | swallowed-error | error | universal |
| [QCR-F001](docs/rules.md#qcr-f001) | focused-test | error | runners with focus |
| [QCR-F002](docs/rules.md#qcr-f002) | skipped-test | warn | universal |
| [QCR-D001](docs/rules.md#qcr-d001) | duplicate-test | warn | universal |
| [QCR-N001](docs/rules.md#qcr-n001) | missing-negative-case | info | universal |
| [QCR-M001](docs/rules.md#qcr-m001) | over-mocking | error / warn | universal + framework subject detection |
| [QCR-P001](docs/rules.md#qcr-p001) | snapshot-only | warn / info | universal |
| [QCR-C001](docs/rules.md#qcr-c001) | missing-cleanup | warn | universal |
| [QCR-X001](docs/rules.md#qcr-x001) | parse-error | info | universal |
| [QCR-X002](docs/rules.md#qcr-x002) | suppression-without-reason | info | universal |
| [QCR-X003](docs/rules.md#qcr-x003) | no-static-adapter | info | generic adapter |
| [QCR-G001](docs/rules.md#qcr-g001) | unmatched-step | warn | Gherkin |
| [QCR-K001](docs/rules.md#qcr-k001) | perf-no-thresholds | warn | k6, JMeter |

With LLM mode on, three more ids can appear: [QCR-L000](docs/rules.md#qcr-l000) (the LLM review of a file did not run), [QCR-L001](docs/rules.md#qcr-l001) (a problem the model found) and [QCR-L002](docs/rules.md#qcr-l002) (a case that is not tested).

[docs/rules.md](docs/rules.md) has every rule with its options, bad and good examples (in TypeScript, Python and Java, and in most Tier 2 languages), and how to suppress a finding with a reason. `qa-core-review explain <ruleId>` prints the same in your terminal, in the language of your project:

```text
$ npx qa-core-review explain QCR-E001 --language java
QCR-E001  swallowed-error

An assertion failure that is caught and ignored, so the test passes when the check fails.

Default severity: error
Scope: universal
Languages: all
Needs from the file: try-blocks
Java: the rule applies
Turn it off: "rules": { "QCR-E001": "off" } in the config, or --disable QCR-E001
Docs: https://github.com/sprintsynergyio/qa-core-review/blob/main/docs/rules.md#qcr-e001

A catch block that hides a failed assertion
  Fix: Take the assertion out of the try block, or throw the error again in the catch block. To go on after a failed check, use soft assertions (AssertJ SoftAssertions, TestNG SoftAssert).
  Bad:
    try {
        assertEquals("$32.39", cart.total());
    } catch (Throwable ignored) {
        // nothing
    }
  Good:
    assertEquals("$32.39", cart.total());

A .catch() handler that hides a failed assertion
  Fix: Remove the .catch() from the assertion, so that a failed check fails the test. To go on after a failed check, use a soft assertion.
  No example for Java yet.
```

Copied from a real run of version 0.2.0 on 2026-12-09, in a copy of `example-project/java`.

Several rules look for the same problems as checks of [qa-core-verify](https://github.com/sprintsynergyio/qa-core-verify), which audits Playwright suites. The table in [docs/rules.md](docs/rules.md) names the matching qa-core-verify check for each rule.

### How well the rules work

The rules are measured on an eval corpus of 328 test files written for this repo, each labelled by hand with the findings a careful reviewer would report, before the tool was run on it. Many tests in each language need no finding (about half in the Tier 1 languages), and many of those look like a problem and are not one.

There are 80 files for the Tier 1 languages (35 JS/TS, 22 Python, 23 Java), 245 for Tier 2 (49 Robot Framework, 36 C#, 35 k6 and JMeter, 25 Gherkin, 23 Ruby, 23 PHP, 19 Postman, 18 Kotlin, 17 Go) and 3 Tier 3 files.

On its first run against the Tier 1 part of the corpus, before 0.1.0, the tool had a precision of 0.92 and a recall of 0.93 over all labels. The corpus was then used to tune the rules and the adapters, so the numbers that `npm run eval` prints today (precision 1.00 and recall 0.98 over all 740 labels, on 2026-12-09) are higher and say less about code the tool has not seen. The corpus, the labels and the thresholds CI holds the rules to are in [evals/README.md](evals/README.md).

## The review page

`npx qa-core-review ui` runs the review, then serves a local page on `127.0.0.1` and opens it in your browser:

```text
$ npx qa-core-review ui --no-open
Summary: 12 pass, 16 review, 17 fail. 21 errors, 27 warnings, 14 info. 0 suppressed.
Reports: .qa-core/review/report.json
Review page: http://127.0.0.1:34739/?t=...
Decide on each test there, then click Finish. Press Ctrl+C to stop.
```

Copied from a real run of version 0.2.0 on 2026-12-09 in a copy of `example-project`. `--no-open` prints the address instead of opening a browser; that machine had no desktop. The token at the end of the address is shortened to `...` here; it is a new random value on every run, and the page refuses requests without it.

![The review page with a Python test open: the source with line numbers, and each finding in a box under its line with a Dismiss button and a comment field.](docs/images/review-ui-mixed.png)

- The sidebar lists the tests by language and file, each with its verdict. Filter by verdict, by language, or to the tests you have not decided yet.
- Each test shows its source with every finding in a box under its line: the rule, the message, the evidence, the fix and a good example. **Dismiss** a finding that is not a problem in this place, or write a comment on it.
- Decide per test: **Approve** (key A), **Reject** (key R) or **Comment only** (key C). J and K move to the next and the previous test. **Approve all passing** approves every undecided test that has a pass verdict.
- **Finish** shows the outcome and the feedback prompt, with a **Copy prompt** button, and saves the prompt to `.qa-core/review/feedback.md`. The outcome is "changes requested" when you rejected a test, or when a test you did not approve still has an error finding you did not dismiss.

Paste the prompt into your agent. This is part of the prompt from a real session of version 0.2.0 on 2026-12-09, made through the page's API on two of the example files: the TypeScript test was rejected with a comment, and two passing tests were approved.

```markdown
# Test review feedback from qa-core-review

Outcome: CHANGES REQUESTED
Reviewed: 7 tests and 1 file-level item in 2 files. Approved 2, rejected 3 (1 by the reviewer, 2 not decided with open errors), comments 2 (2 not decided with open warnings only), not decided with nothing to fix 1.

Please fix the rejected tests below. Keep approved tests unchanged. Do not delete a test to make it pass, and do not weaken an assertion. After the fix, every test must still be able to fail when the feature is broken.

## Rejected

...

### saucedemo-ts/tests/ai-written.spec.ts:11 "SauceDemo shopping flow > user can add a product to the cart" (TypeScript, playwright)
Reviewer comment: Remove test.only and check the badge text with an awaited expect.
- QCR-F001 (line 11): This test is focused, so the runner skips every other test. Fix: remove the focus before you commit. To stop it from coming back, let CI refuse focused tests (Playwright forbidOnly, Mocha --forbid-only).
- QCR-W001 (line 13): Hard wait of 3000 ms. Fix: wait for a condition instead: a web-first assertion, an explicit wait (WebDriverWait, waitForResponse) or a polling helper. For timing failures that come and go, see qa-core-flaky.
- QCR-S001 (line 15): Selector picks an element by its position in the page: #inventory_container > div > div:nth-child(1) button. Fix: prefer role, label or test id selectors. For Playwright suites, qa-core-heal can repair many broken locators at once.
- QCR-A003 (line 16): This checks only that a locator or element object exists, and it always does. It says nothing about the page. Fix: check what the element shows or does, for example that it is visible or has the right text.
- QCR-A003 (line 20): This checks only that a locator or element object exists, and it always does. It says nothing about the page. Fix: check what the element shows or does, for example that it is visible or has the right text.

## Comments (change only if you agree)

...

When done, run `qa-core-review --diff HEAD` and make sure it reports no errors.
```

The `...` lines stand for the two rejected Python tests and the two Python tests with comments, left out here. Each heading names the language and the framework, so the agent fixes the test in the right idiom.

`qa-core-review ui --gate` waits until you click Finish, prints the prompt on stdout, and exits 0 when you approved or 1 when you asked for changes. Your decisions are kept in `.qa-core/review/session.json`, so a page refresh or the next run keeps them.

## Use with Claude Code, Cursor and Codex

### Claude Code

```text
$ npx qa-core-review init --claude
The hooks and the /qa-review command run `npx --no-install qa-core-review`: package.json lists qa-core-review in devDependencies.
Wrote .claude/settings.json
Added the PostToolUse hook to .claude/settings.json: npx --no-install qa-core-review hook claude-post-edit
Added the Stop hook to .claude/settings.json: npx --no-install qa-core-review hook claude-stop
Wrote .claude/commands/qa-review.md
Wrote .claude/skills/qa-core-review/SKILL.md
```

Copied from a real run of version 0.2.0 on 2026-12-09, in a copy of `example-project/saucedemo-ts` with qa-core-review listed as a dev dependency. The `/qa-review` command runs the tool the same way as the hooks: `qa-core-review` instead of `npx --no-install qa-core-review` in a project that uses the binary.

- **Post-edit hook.** After Claude writes or edits a test file, the hook reviews that one file. When it finds an error, it shows Claude the findings and Claude fixes the test before it goes on. It takes well under 2 seconds for a 1,000-line file.
- **Stop hook.** When Claude finishes a turn, the hook reviews every test file that changed since the last commit, in every language, and sends the errors back to Claude as a feedback prompt. With `"claude": { "stopGate": "ui" }` in the config it opens the review page and waits for your decisions instead. If no browser opens, open the address in `.qa-core/review/gate-url.txt`.
- **`/qa-review`** asks Claude to run the review and fix what it finds. `/qa-review deep` adds the LLM review, done by Claude itself with nothing sent by the tool. `/qa-review ui` opens the review page. If no browser opens, the address of the page is in `.qa-core/review/gate-url.txt` while the page waits.
- **The skill** tells Claude how to fix tests without deleting them or weakening assertions.

This is what Claude sees from the post-edit hook after it writes the example test (the hook exits 2, which makes Claude Code show the text to Claude):

```text
qa-core-review found 3 test problems in tests/ai-written.spec.ts:
QCR-F001 line 11 "SauceDemo shopping flow > user can add a product to the cart": This test is focused, so the runner skips every other test.
  Fix: Remove the focus before you commit. To stop it from coming back, let CI refuse focused tests (Playwright forbidOnly, Mocha --forbid-only).
QCR-A003 line 16 "SauceDemo shopping flow > user can add a product to the cart": This checks only that a locator or element object exists, and it always does. It says nothing about the page.
  Fix: Check what the element shows or does, for example that it is visible or has the right text.
QCR-A003 line 20 "SauceDemo shopping flow > user can add a product to the cart": This checks only that a locator or element object exists, and it always does. It says nothing about the page.
  Fix: Check what the element shows or does, for example that it is visible or has the right text.
Fix these test problems before you continue. Do not delete tests or weaken assertions to silence them.
```

Copied from a real run of version 0.2.0 on 2026-12-09: the hook input of a `Write` was piped into `npx --no-install qa-core-review hook claude-post-edit` in the same folder. Warnings do not block here; the Stop hook and the review page show them.

### Cursor and Codex (beta)

Beta: the setup files and the Cursor stop hook pass their tests, but have not yet been checked in a real Cursor or Codex session. If you try them, please open an issue with what worked and what did not.

- `npx qa-core-review init --cursor` writes a project rule (`.cursor/rules/qa-core-review.mdc`) with the test file globs of your languages, and a stop hook in `.cursor/hooks.json` that sends error findings back to the agent.
- `npx qa-core-review init --codex` adds a section to `AGENTS.md` that tells Codex to run the review after it writes tests. An optional Codex Stop hook is described in the docs.

```text
$ npx qa-core-review init --cursor
Test files of: js (JavaScript, TypeScript).
Wrote .cursor/rules/qa-core-review.mdc
The stop hook and the rule run `npx --no-install qa-core-review`: package.json lists qa-core-review in devDependencies.
Wrote .cursor/hooks.json
Added the stop hook to .cursor/hooks.json: npx --no-install qa-core-review hook cursor-stop
$ npx qa-core-review init --codex
Test files of: js (JavaScript, TypeScript).
The AGENTS.md section runs `npx --no-install qa-core-review`: package.json lists qa-core-review in devDependencies.
Wrote AGENTS.md
```

Copied from a real run of version 0.2.0 on 2026-12-09, in the same folder as for Claude Code. Running any `init` again is safe: it adds nothing that is already there. Every step, and what each hook does, is in [docs/integrations.md](docs/integrations.md).

## CI

### GitHub Action

The action reviews the tests a pull request changes, keeps one comment on the pull request up to date, and fails the job on errors. The workflow is the same for a JavaScript, Python or Java repo:

```yaml
name: Test review
on: pull_request
permissions:
  contents: read
  pull-requests: write
jobs:
  review:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v7
        with:
          fetch-depth: 0
      - uses: sprintsynergyio/qa-core-review@v0.2.0
        with:
          fail-on: error
```

Set `sarif: true` (and add `security-events: write`) to see the findings in code scanning. Inputs, the comment, and how to run it next to qa-core-prcheck: [docs/github-action.md](docs/github-action.md).

### GitLab, Azure DevOps, Jenkins, Bitbucket and pre-commit

`init` writes the pipeline file, or prints it when you already have one:

```text
$ npx qa-core-review init --ci gitlab
Wrote .gitlab-ci.yml
$ npx qa-core-review init --pre-commit
Wrote .pre-commit-config.yaml
```

Copied from a real run of version 0.2.0 on 2026-12-09, in the same folder as above. The providers are `github`, `gitlab`, `azure`, `jenkins` and `bitbucket`. Each template reviews the tests the pull request changes and shows the findings where that CI system shows test results. For Husky and Lefthook, use `npx qa-core-review --staged --fail-on error`. Every provider step by step: [docs/ci.md](docs/ci.md).

## Config

No config is needed. To change something, add `qa-core-review.config.json` (or `.yaml`) at the root of the project. `npx qa-core-review init --config json` writes one with every key at its default.

```json
{
  "failOn": "error",
  "exclude": ["**/node_modules/**", "legacy/**"],
  "rules": {
    "QCR-W001": { "maxMs": 250 },
    "QCR-N001": "off"
  },
  "suppressions": [
    { "file": "tests/smoke/**", "rules": ["QCR-A001"], "reason": "Smoke tests only check that the page loads." }
  ]
}
```

The same in YAML:

```yaml
failOn: error
exclude: ["**/node_modules/**", "legacy/**"]
rules:
  QCR-W001: { maxMs: 250 }
  QCR-N001: "off"
suppressions:
  - file: "tests/smoke/**"
    rules: [QCR-A001]
    reason: Smoke tests only check that the page loads.
```

A finding can also be suppressed in the code, with a reason: `// qa-core-review-disable-next-line QCR-W001 -- the animation has no event to wait for` (or `#` in Python). Every key: [docs/config.md](docs/config.md).

## Accept the findings you have today

An older suite can have many findings. To turn the review on without fixing them all first, record them in a baseline file and commit it. From then on only a new finding fails, in the terminal, in CI and in the Claude Code and Cursor hooks:

```text
$ qa-core-review --quiet
Summary: 3 pass, 6 review, 5 fail. 5 errors, 10 warnings, 4 info. 0 suppressed.
$ qa-core-review baseline update
Recorded 19 findings in qa-core-review.baseline.json.
$ qa-core-review --quiet
Summary: 14 pass, 0 review, 0 fail. 0 errors, 0 warnings, 0 info. 0 suppressed.
19 findings accepted by qa-core-review.baseline.json.
```

Then a new test with no assertion is added to `tests/test_cart.py`:

```text
$ qa-core-review tests/test_cart.py
qa-core-review 0.2.0 · 1 file · 8 tests · static rules · Python

fail  tests/test_cart.py:54  test_clear
  QCR-A001  error  54:1  This test has no assertion, so it passes whatever the code does.
    Evidence: test_clear
    Fix: Add an assertion that checks the value the code returns or the state it changes, for example a return value, a field, a response body or a visible element.

pass  tests/test_cart.py:6  test_add_item

pass  tests/test_cart.py:12  test_remove_item  (baselined: QCR-A001)

pass  tests/test_cart.py:19  test_total  (baselined: QCR-A002)

pass  tests/test_cart.py:27  test_total_of_two_items

pass  tests/test_cart.py:34  test_total_of_two_products  (baselined: QCR-D001)

pass  tests/test_cart.py:41  test_cart_looks_as_before  (baselined: QCR-P001)

pass  tests/test_cart.py:47  test_remove_unknown_item  (baselined: QCR-F002)

Summary: 7 pass, 0 review, 1 fail. 1 error, 0 warnings, 0 info. 0 suppressed.
6 findings accepted by qa-core-review.baseline.json.
By language: Python 8 tests.
Reports: .qa-core/review/report.json
```

Copied from a real run of version 0.2.0 on 2026-12-09, in a git copy of `example-project/python`. The tool uses `qa-core-review.baseline.json` in the project root by itself; `--no-baseline` turns it off. Run `qa-core-review baseline prune` after fixing old findings to drop their entries. A finding stays accepted when lines move, and is new again when its file or test is renamed. Details: [docs/config.md](docs/config.md#accepting-findings-that-are-already-there).

## LLM deep review and privacy

The static rules find tests that check nothing by their structure. The optional LLM review adds what only a reader can say: this assertion checks the wrong thing, this case is missing. It is the only review for Tier 3 files. It is off by default, and it is in beta: the provider modes (`anthropic`, `openai`) are tested against recorded replies, not yet against a live provider.

| Mode | Network | What happens |
| --- | --- | --- |
| `off` (default) | none | Static rules only. |
| `claude-code` | none | Writes `.qa-core/review/llm-prompt.md`, and your Claude Code session does the review itself. No key. |
| `anthropic` | `api.anthropic.com` | Sends the test files under review, with your `ANTHROPIC_API_KEY`. |
| `openai` | `api.openai.com` | Sends the test files under review, with your `OPENAI_API_KEY`. |

```text
$ npx qa-core-review --llm claude-code --quiet
qa-core-review: the prompt for the deep review is in .qa-core/review/llm-prompt.md. Nothing was sent. Ask Claude Code to read it and do the review it describes.
Summary: 12 pass, 16 review, 17 fail. 21 errors, 27 warnings, 14 info. 0 suppressed.
```

Copied from a real run of version 0.2.0 on 2026-12-09, in a copy of `example-project`.

The privacy rules:

1. In `off` and `claude-code` mode the tool makes no network request at all. A test proves it by running a full review with every network API made to throw.
2. In `anthropic` and `openai` mode the tool first prints which files, how many characters and which host. In a terminal it asks `Send N files to <host>? (y/N)`. With no terminal (CI, a hook) it stops with exit code 2 unless you pass `--yes-send-code` or set `QA_CORE_REVIEW_SEND_CODE=1`.
3. Only the test files under review are sent, plus the module under test when you set `llm.includeSubject`. Never `.env` files, config files, manifests, or files outside the project root.
4. Redaction is on by default: values given to names such as `password`, `token`, `apiKey` or `session`, and text with the shape of a secret (JWTs, AWS keys, `sk-`, `ghp_`, `github_pat_`, `xoxb-` tokens, private keys, email addresses) are replaced with `<redacted>` before sending. Line numbers do not change.
5. API keys come only from environment variables. They are never logged, never written to a report, and masked in error messages.
6. Files over `llm.maxCharsPerFile` are skipped with an info finding, and at most `llm.maxFilesPerRun` files are sent per run.

A model finding is at most a warning unless you set `llm.allowErrors`, so with the default `--fail-on error` the LLM cannot fail your build. Read [docs/privacy.md](docs/privacy.md) before you turn it on, and [docs/llm.md](docs/llm.md) for the settings and proxies.

The only other command that uses the network is `qa-core-review comment`, which the GitHub Action runs to post the pull request comment.

## Exit codes

| Code | Meaning |
| --- | --- |
| 0 | No unsuppressed finding at or above `--fail-on` (default `error`), or the review page gate was approved. |
| 1 | Findings at or above `--fail-on`, or the gate asked for changes. |
| 2 | Usage or config error: a bad flag, an invalid config, a path that does not exist, or a `--diff` base git does not know. |
| 3 | Internal error. Please open an issue at https://github.com/sprintsynergyio/qa-core-review/issues. |

A file that cannot be parsed is not exit code 2: it is a `QCR-X001` finding. A file in a language with no static rules is a `QCR-X003` finding.

## How it fits with the other SprintSynergy tools

| Tool | What it does | With qa-core-review |
| --- | --- | --- |
| [qa-core-verify](https://github.com/sprintsynergyio/qa-core-verify) | Audits a Playwright suite and, with runtime checks, proves that tests go red when the feature breaks. | qa-core-review is the fast static gate while tests are written, in any language. qa-core-verify is the deeper runtime proof for Playwright suites. |
| [qa-core-prcheck](https://github.com/sprintsynergyio/qa-core-prcheck) | Picks and runs the Playwright tests a pull request can affect, and posts one summary. | Run both actions in one job today. A proposal to show the test review inside the prcheck summary is in [docs/prcheck-integration.md](docs/prcheck-integration.md). |
| [qa-core-heal](https://github.com/sprintsynergyio/qa-core-heal) | Repairs broken Playwright locators. | The `QCR-S001` brittle selector fix points to it. |
| [qa-core-flaky](https://github.com/sprintsynergyio/qa-core-flaky) | Triages flaky tests. | The `QCR-W001` hard wait fix points to it for timing failures. |
| [playwright-migrate](https://github.com/sprintsynergyio/playwright-migrate) | Migrates Selenium and Cypress suites to Playwright. | An option when a Selenium or Cypress suite has many `QCR-S001` and `QCR-W001` findings. |

## Roadmap

Planned after v0.2.0:

- Static adapters for more Tier 3 languages, in order of demand: Scala (ScalaTest), Swift (XCTest), Rust, Dart (Flutter tests), Elixir (ExUnit).
- Fix suggestions as code patches in the review page.
- Read a qa-core-verify report and show runtime proof next to static findings.
- A requirements-to-test-cases gap view (spec in, missing cases out).
- `pyproject.toml` (`[tool.qa-core-review]`) config, and a CodeClimate report format for GitLab code quality.
- A VS Code extension.

## Documentation

| Doc | For |
| --- | --- |
| [docs/rules.md](docs/rules.md) | Every rule with examples per language, options, suppression, the support matrix |
| [docs/languages.md](docs/languages.md) | Coverage tiers, Tier 3 files and line patterns |
| [docs/config.md](docs/config.md) | Every config key with its default, and the baseline file |
| [docs/integrations.md](docs/integrations.md) | Claude Code, Cursor, Codex and pre-commit setup |
| [docs/github-action.md](docs/github-action.md) | The GitHub Action and the pull request comment |
| [docs/ci.md](docs/ci.md) | GitLab, Azure DevOps, Jenkins, Bitbucket, pre-commit, Husky, Lefthook |
| [docs/binary.md](docs/binary.md) | The standalone binary |
| [docs/docker.md](docs/docker.md) | The Docker image |
| [docs/llm.md](docs/llm.md) | The LLM deep review |
| [docs/privacy.md](docs/privacy.md) | What can leave your machine, and when |
| [docs/adapters.md](docs/adapters.md) | How adapters work, and how to add a language |
| [docs/prcheck-integration.md](docs/prcheck-integration.md) | A proposal for qa-core-prcheck |
| [CHANGELOG.md](CHANGELOG.md) | Release notes |

## Contributing

Bug reports and ideas are welcome as issues. To add a language or a framework, read [docs/adapters.md](docs/adapters.md#adding-a-language-adapter): an adapter turns test files into the shared model, so the existing rules work on the new language without changes. To work on the tool:

```bash
npm ci
npm run build
npm test
node dist/cli.js example-project
```

## License

MIT. Copyright (c) 2026 SprintSynergy. See [LICENSE](LICENSE).

---

<p align="center">
  <strong>Built by <a href="https://sprintsynergy.com">SprintSynergy</a></strong>
</p>
