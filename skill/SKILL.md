---
name: qa-core-review
description: Review test code with qa-core-review and fix what it finds, in any language (TypeScript, JavaScript, Python, Java and more). Use it after you write or edit tests, and when the user asks "review my tests", "are these tests any good", "check the tests you wrote", or asks whether a test can actually fail. It finds tests that stay green while checking nothing, such as tests with no assertion, assertions that cannot fail, hard waits, swallowed errors, focused or skipped tests and over-mocking.
---

# qa-core-review

qa-core-review reads test files without running them and reports tests that pass whatever the code does. It works the same way for every supported language, through one set of rules. Use it to check your own tests before you call the work done.

The project runs the tool as `npx qa-core-review` when it is installed in `node_modules`, or as `qa-core-review` when the binary is on PATH. Use whichever the project has. The examples below use `npx qa-core-review`.

## Core rules

1. Never delete a test, skip it, or weaken an assertion to make a finding go away. A test must still be able to fail when the feature it covers is broken.
2. Never suppress a finding without a reason. If you are sure a finding is wrong, add `qa-core-review-disable-next-line <rule id> -- <reason>` above the line, with the comment syntax of the file (`//` or `#`), and tell the user why.
3. Fix each test in the idioms of its own language and framework: `expect(...)` matchers in Playwright or Jest, `assert` in pytest, `assertEquals` or AssertJ in JUnit, and so on. Do not bring the style of one framework into another.
4. The user decides. When the user reviews the tests in the review page, their decisions and comments win over your own view. Apply what they asked for and nothing more.
5. Change only the tests that have findings, or that the user rejected. Keep approved tests as they are.

## Workflow

1. Run `npx qa-core-review --diff HEAD --stdout markdown` to review the tests changed since the last commit. To review given files instead, run `npx qa-core-review <file> <file>`.
2. Read each finding: the rule id, the line, the message, the evidence and the fix. Run `npx qa-core-review explain <rule id> --language <language>` when you need the bad and good examples of a rule.
3. Fix every error first, then every warning. Info findings are hints: act on them when they point at a real gap, such as a missing negative case.
4. Run step 1 again. Repeat until there are no errors.
5. For a deeper review, or for files in a language with no static rules yet, run `npx qa-core-review --diff HEAD --llm claude-code`, read `.qa-core/review/llm-prompt.md`, and do the review it describes yourself. Nothing is sent anywhere in this mode.
6. Tell the user what you changed, test by test, and which findings you left with a suppression comment and why.

## When a hook reports findings

With `qa-core-review init --claude`, two hooks run in this project. After you write or edit a test file, the post-edit hook reviews that file and shows you its error findings. When you stop, the Stop hook reviews every changed test file and, if errors are left, sends you the feedback to fix them. In both cases, fix the findings with the rules above and go on with the task.
