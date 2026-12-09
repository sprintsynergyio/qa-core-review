# Rule evals

`npm run eval` reviews the files in `evals/corpus/` and compares what the tool finds with what a person said it should find (`evals/labels.json`). It prints precision and recall per rule and per language, and fails when a threshold of SPEC.md Section 17.5 is missed. CI runs it on every push.

## The corpus

Every folder `corpus/<language>/<framework>/` is a small project of its own, with a manifest (`package.json`, `requirements.txt`, `pyproject.toml` or `pom.xml`) and test files. The eval reviews each folder on its own, with the default config, as a user would.

| Language | Files | Frameworks |
| --- | --- | --- |
| TypeScript and JavaScript | 35 | Playwright 10, Cypress 5, Jest 6, Vitest 6, Mocha 4, WebdriverIO 4 |
| Python | 22 | pytest 8, unittest 4, Playwright for Python 5, Selenium 5 |
| Java | 23 | JUnit 5 6, JUnit 4 3, TestNG 4, Selenium 5, REST Assured 5 |
| Ruby | 23 | RSpec 13 (models, services with rspec-mocks, a Rack API, shared examples), Capybara 10 (feature specs with page objects, one plain Selenium spec) |
| Robot Framework | 49 | SeleniumLibrary, Browser library and RequestsLibrary suites, with shared `.resource` files |
| Go | 17 | `testing` 9 (table-driven tests, subtests, `httptest`, `TestMain`, examples and benchmarks), testify 8 (`assert`, `require`, `suite`, testify `mock` and gomock) |
| Kotlin | 18 | JUnit 5 8 (kotlin.test and JUnit asserts, AssertJ, MockK, coroutines, Selenium with page objects and a base class, REST Assured), Kotest 10 (FunSpec, StringSpec, DescribeSpec, BehaviorSpec, ShouldSpec, FreeSpec, data tests, MockK, Selenium) |
| C# | 36 | NUnit 9, xUnit 9, MSTest 9, Playwright for .NET 9, each a .NET project with page objects or a base test class in separate files |
| PHP | 23 | PHPUnit 11 (attributes and docblock annotations, PHPUnit 9 leftovers, data providers, PHPUnit mocks, Mockery and Prophecy, snapshots), Laravel 7 (feature tests with fakes, a Dusk browser test, one Pest file that must stay unreviewed), Selenium 5 (php-webdriver with page objects and a base test class, Symfony Panther) |
| Gherkin | 25 | Feature files, each folder a Cucumber project with real step definitions: Cucumber.js 5, playwright-bdd 2, behave 3, pytest-bdd 2, Cucumber-JVM 3, Cucumber-Ruby 4, Reqnroll 3, SpecFlow 2, and 1 project with JavaScript and Ruby steps side by side |
| Postman | 19 | Collections run with Newman: an e-commerce API with a login that stores a token, Postman exports with item ids, saved examples and `protocolProfileBehavior`, collection-level tests, the old `tests[]` syntax, v2.0 with disabled events, an OpenAPI-generated collection, `pm.sendRequest` callbacks, lodash loops and a `done` callback. An environment and a data file sit next to them and are not tests |
| Performance (k6, JMeter) | 35 | JMeter 14: test plans with thread groups of every kind, disabled elements, every common assertion, controllers, timers, CSV data and an AutoStop listener. k6 21: k6 scripts with scenarios, executors, thresholds, setup and teardown, groups, batches, shared helper modules, WebSocket and three `k6/browser` scripts (one in TypeScript) |
| Generic (Tier 3) | 3 | Scala, Rust, Swift |

The files are written for the eval. None is a copy of a rule fixture, and a test checks that. They mix tests that check nothing with tests that are fine, so about half of the tests in each language carry no label. Many of those look like a problem and are not one: a wait for a condition, a `fail(...)` after a call that must throw, a mock of something the code under test depends on, a check of one exact call on a mock.

The tests of the corpus are never run. The code they would test does not exist.

## The labels

`labels.json` lists, for every test file, the findings a careful reviewer would report: the rule and the line. A file with nothing to report has an empty list. The labels are written by hand, before the tool is run on the file. A finding and a label match when the file, the rule and the line are the same.

Where a finding belongs on a line:

| Finding | Line |
| --- | --- |
| A test with no assertion, a skipped or focused test | The line where the test starts: the `@Test` line in Java. For a decorator or an annotation that skips, that line. |
| An assertion that checks nothing | The line where the assertion starts |
| A sleep, a selector, a mock of the code under test | The line of the call |
| A check of a reply the test set on a mock itself | The line of the assertion |
| A swallowed failure | The `try` line, or the line of the promise chain |
| A copy of another test | The line where the second test starts |
| A group of happy paths (QCR-N001) | The line of the suite, or of the first test when the file has no suite |
| A Tier 3 file (QCR-X003) | Line 1 |
| A load script with no thresholds (QCR-K001) | The line where its first scenario function starts, or the first thread group of a JMeter plan |
| A thread group with no assertion, skipped or copied (JMeter) | The line of the thread group element |

## The thresholds

For each Tier 1 and Tier 2 language:

- findings that are errors: precision of at least 0.95 per rule,
- findings that are warnings: precision of at least 0.85 per rule,
- rules whose default level is error: recall of at least 0.85.

A Tier 3 file must give QCR-X003 and nothing else.

Precision is checked by the level of each finding, not of its rule. Some rules have a case with low confidence that they report as info, a hint: a pick of the first match after a sort (QCR-S001), test data made over HTTP and never deleted (QCR-C001), a test whose only check is a call on a mock (QCR-M001), and all of QCR-N001. A hint does not fail a build and does not ask for a review, so it is not held to a threshold. Hints that match no label are counted in the `hints` column, and the line under the overall table says what precision would be with them counted as wrong.

## Known gaps

`known-gaps.json` lists the checks that are below their threshold today, each with the value it has and the reason. Such a check is printed as a known gap on every run and does not fail it, as long as it is no worse than the value on file. When the check passes again the run fails until the entry is taken out, so the list cannot go stale. The list is empty today, so every threshold is strict.

Do not add an entry to make a red run green. An entry is a decision that the gap is accepted for now, and the reason must name the labels that are missed.

## Reading the output

```
node evals/run.mjs             # the tables
node evals/run.mjs --details   # also every missed label and every extra finding
```

`labelled` is the number of labels, `found` the findings that are errors or warnings plus the hints that match a label, `tp` the matches, `fp` the findings with no label, `fn` the labels with no finding.

## Adding a file

1. Write the file in `corpus/<language>/<framework>/`. Do not copy a fixture.
2. Add its entry to `labels.json` before you run the tool on it. List what you would report in a review, with the lines of the table above. Add the hard cases too: code that looks wrong and is fine.
3. Run `node evals/run.mjs --details`.
4. When the tool and a label disagree, decide who is right by reading the test, not by what makes the numbers better. A label that was wrong is corrected and the change is named in the pull request. A tool that was wrong is fixed in the adapter where that is possible, or the miss stays in the numbers.
