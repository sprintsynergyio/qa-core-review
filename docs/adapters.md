# Adapters

A language adapter turns a test file into the normalized test model. Rules read only that model, so a rule written once works for every language. This page describes how detection, parsing and the adapters work, and ends with the steps to [add a language adapter](#adding-a-language-adapter).

Thirteen adapters ship in v0.2.0: `js` (JavaScript and TypeScript), `python` and `java` at Tier 1; `dotnet` (C#), `go`, `ruby`, `kotlin`, `php`, `robot` (Robot Framework), `gherkin` (Cucumber feature files), `postman` (Postman and Newman collections) and `perf` (k6 and JMeter) at Tier 2; and `generic` at Tier 3 for every other language. `qa-core-review adapters` lists them with their frameworks, extensions and capabilities.

## Project detection and file discovery

Run `qa-core-review detect` to see what a review would cover. It prints the projects found, their frameworks with the evidence for each, and the number of test files per adapter. `--format json` prints the same as data (`schemas/detect.schema.json`).

### The file list

Inside a git repo the file list comes from git: tracked and untracked files, without ignored files and without files deleted from disk. Outside a git repo it is a directory walk that skips the default excludes (`node_modules`, `dist`, `build`, `target` and so on) and `.git`. The config `exclude` globs are then applied in both cases.

### Projects

Every adapter is asked about every folder that holds files. An adapter answers from the manifest files in that folder. Detection only reads files. It never runs npm, pip, Maven, Gradle or any other tool.

| Adapter | A folder is a project when it has | Frameworks come from |
| --- | --- | --- |
| `js` | `package.json`, or a runner config file | `dependencies` and `devDependencies` in `package.json`; `playwright.config.*`, `cypress.config.*`, `jest.config.*`, `vitest.config.*`, `.mocharc*`, `wdio.conf.*` |
| `python` | `pyproject.toml`, `requirements*.txt`, `setup.cfg`, `setup.py`, `Pipfile`, `poetry.lock`, `tox.ini` or `pytest.ini` | dependency names in those files (not `poetry.lock`); `pytest.ini`; `conftest.py`. With no runner found, `unittest` is assumed. A folder whose manifest names `behave` or `pytest-bdd` and that has no Python test file is not a Python project: its tests are feature files. |
| `java` | `pom.xml`, `build.gradle` or `build.gradle.kts` | Maven and Gradle coordinates in those files, read as text |
| `go` | `go.mod` | `go-testing` always; `testify` when `go.mod` requires `github.com/stretchr/testify`. `vendor/` and `testdata/` are left out. |
| `gherkin` | a manifest that names a Cucumber runner (`@cucumber/cucumber`, `playwright-bdd` or `@badeball/cypress-cucumber-preprocessor` in `package.json`; `behave` or `pytest-bdd` in a Python manifest; `io.cucumber` in `pom.xml` or Gradle; `cucumber` in a `Gemfile`; Reqnroll or SpecFlow in a `.csproj`), or a Cucumber config file (`cucumber.js`, `cucumber.yml`, `behave.ini`, `reqnroll.json` and others). Feature files with no such folder above them belong to one project at the root, which is there only when such files exist. | `cucumber`, and the libraries of the step definitions in the same manifests: Playwright, Selenium, Cypress, Capybara, REST Assured |

A dependency name must match as a whole name: `@types/mocha` is not Mocha, and the JUnit 5 BOM is not JUnit 4.

Some files only hint at a project: a lone `tsconfig.json` or `jsconfig.json`, a lone `conftest.py`, a lone `settings.gradle`. Such a folder becomes a project only when the same adapter has no project above it. This keeps a `tests/conftest.py` from hiding the frameworks declared in the `pyproject.toml` one level up.

### Which project a file belongs to

A file belongs to the nearest project above it for its own adapter. A Java service with Playwright tests in an `e2e/` folder that has its own `package.json` gives two projects: the Java files go to the `pom.xml` project and the TypeScript files go to the `e2e` project. A file with no project above it is still reviewed; its frameworks then come from the file itself.

### Which files are test files

Each adapter has default include globs (for example `**/*.{spec,test,cy}.*` and `**/tests/**` for `js`, `**/test_*.py` for `python`, `**/src/test/java/**/*.java` for `java`). A config `include` list replaces the defaults of every adapter. Type declarations and runner config files are never test files.

A file in a language with no static adapter yet goes to the `generic` adapter when it has a known source extension (`.scala`, `.rs`, `.swift` and others, see `src/adapters/generic/languages.ts`; also `.rb`, `.kts` and `.php` files that the Ruby, Kotlin and PHP adapters do not read) and a common test name (`*Test.*`, `*Spec.*`, `*_test.*`, `test_*.*`, or a `test`, `tests`, `spec` or `specs` folder), or when a config `generic` entry matches it. These files are listed, each with the info finding `QCR-X003`, and reviewed only in LLM mode. With line patterns in the `generic` entry, four rules run on them at low confidence. See [Languages](languages.md).

### Config overrides

A `projects` entry in the config gives a project at its `path`, so it is the nearest project for the files below it and wins over detection:

- `runner` replaces the detected runners. `libraries` are added.
- `language` picks the adapter and limits the folder to that language: files of other languages under the path are not reviewed.
- `include` adds test file globs for the folder. `exclude` removes files. Both are relative to the root, like every other glob in the config.
- Without `language`, the entry applies to the adapter that knows its `runner` or `libraries`.

## Parsing

### One parser for every language

Files are parsed with [tree-sitter](https://tree-sitter.github.io/tree-sitter/) compiled to WebAssembly (`web-tree-sitter`), plus one grammar `.wasm` file per language in `grammars/`. Nothing is compiled when you install the tool, and no Python, JDK or other toolchain is ever run. The same files work on Linux, macOS and Windows.

The parser service is `createTreeSitterService()` in `src/parse/treesitter.ts`:

| Method | What it does |
| --- | --- |
| `parse(grammar, text)` | Parses LF-normalized text. Returns the tree, or `null` when the grammar cannot be loaded. |
| `parseForReview(grammar, text)` | Like `parse`, and also decides whether the file must go to the lexical scanner (see "Fallback order"). |
| `query(grammar, source)` | Compiles a tree-sitter query (`.scm` source) once and caches it. |
| `loadedGrammars()`, `loadError(grammar)` | What has been loaded, and why a grammar failed to load. |

The parser runtime starts on first use. A grammar is loaded the first time a file of that language is parsed, then kept for the life of the process. Reviewing one Python file loads only the Python grammar.

A tree lives in WebAssembly memory. Call `tree.delete()` when you are done with it.

### Vendored grammars

| Grammar id | Languages | Source package |
| --- | --- | --- |
| `javascript` | JavaScript and JSX | `tree-sitter-javascript` |
| `typescript` | TypeScript | `tree-sitter-typescript` |
| `tsx` | TSX | `tree-sitter-typescript` |
| `python` | Python | `tree-sitter-python` |
| `java` | Java | `tree-sitter-java` |
| `go` | Go | `tree-sitter-go` |

`grammars/manifest.json` is the source of truth. For each grammar it records the npm package and exact version, the integrity hash of the package tarball, the source repository, the license, the ABI version, the size and the sha256 of the `.wasm` file. It also records the `web-tree-sitter` version and the ABI range that version accepts. `grammars/LICENSES.md` holds the license text of every vendored grammar. Only MIT, Apache-2.0 and BSD grammars may be vendored.

The `.wasm` files are the prebuilt ones that the official grammar packages publish on npm, copied unchanged. They are not compiled in this repo, so there is no Emscripten or Docker step and no second build to trust.

`npm test` checks every file against the manifest (size, sha256, ABI) and loads and parses a sample with each grammar on every OS in CI.

To update or add a grammar, run this by hand (it needs the network; nothing in `npm ci` or `npm test` does):

1. Edit `grammars/manifest.json`: change the `version` and set `integrity` to `null`. For a new grammar, add an entry with `id`, `file`, `package`, `version`, `sourceFile` and `"integrity": null`.
2. Run `node scripts/build-grammars.mjs`. It downloads the pinned package, checks the tarball hash, checks the license and the ABI, copies the `.wasm`, and rewrites the manifest and `LICENSES.md`.
3. Run `npm test`.
4. Commit the changed files, and say in the pull request what changed and why.

When `web-tree-sitter` itself is updated, run the same script. It fails if any grammar's ABI falls outside the range the new runtime accepts.

### Fallback order

1. **The tree.** A file with a syntax error still gives a tree. The broken part becomes `ERROR` nodes and the rest of the file is reviewed as usual.
2. **The lexical scanner.** `parseForReview` returns no tree, and a reason, in two cases: the grammar is missing or cannot be loaded (`grammar-unavailable`), or `ERROR` nodes cover more than 30% of the file's text (`too-many-errors`). The adapter then uses the lexical scanner in `src/parse/lexical.ts`, marks the file as partly parsed, and declares a smaller set of capabilities, so only the rules that the scanner can support run, at low confidence.
3. **The generic adapter.** If that also fails, the file gets `QCR-X001` and is handed to the generic adapter.

One thing to know about the 30% rule: tree-sitter sometimes wraps a large region in a single `ERROR` node for a small mistake, such as a missing closing brace at the end of a class. Such a file can cross the limit and go to the scanner even though only one character is wrong.

### The lexical scanner

The scanner knows three things about a language: its line comment markers, its block comment pairs and its string delimiters. `segments(text, syntax)` splits a file into code, string and comment pieces. `scanLines(text, syntax)` gives each line in three views with identical columns:

| Field | Content |
| --- | --- |
| `text` | The line as written. |
| `code` | Comments replaced by spaces. Strings kept. |
| `codeNoStrings` | Comments and the content of strings replaced by spaces. String delimiters kept. |

Line patterns are matched against `codeNoStrings`, so `time.sleep(3)` inside a comment or a string is not reported as a sleep. Each line also lists its comments with their columns, which is how suppression comments are found.

Ready-made syntaxes exist for JavaScript and TypeScript (`JS_LEXICAL`), Python (`PYTHON_LEXICAL`) and Java (`JAVA_LEXICAL`). `lexicalSyntaxFor(commentSyntax)` builds one for any other language from its comment markers.

The scanner is simple on purpose. Two known limits: a JavaScript regex literal that contains a quote character, and a template literal with a backtick inside `${...}`, are read wrong. Findings from the scanner are always low confidence.

### Positions

- Lines and columns are 1-based.
- Text is LF-normalized before parsing (`toLf` removes a byte order mark and turns CRLF into LF), so positions are the same on every OS.
- Columns count UTF-16 code units, the unit of JavaScript strings.
- The end of a span is exclusive: `endColumn` is the column just after the last character.

`spanOfNode(node)` converts a syntax node to a span. `LineIndex` converts character offsets to lines and columns for code that works without a tree.

### Assets

Grammars, schemas and the other files that ship next to the code are read only through `src/assets.ts` (`readAsset('grammars/python.wasm')`), by name, as bytes. The parser is given bytes, never a file path. This is what lets the standalone binary carry its grammars inside the executable.

## The JS/TS adapter (`js`)

The `js` adapter reads JavaScript, TypeScript, JSX and TSX test files for Playwright, Cypress, Jest, Vitest, Mocha, WebdriverIO and node:test. It fills every capability of the model. The code is in `src/adapters/js/`:

| File | What it does |
| --- | --- |
| `vocab.ts` | Every framework name the adapter knows, as data tables. Nothing else holds a matcher or method name. |
| `detect.ts`, `frameworks.ts` | Finds projects, and decides the runner of each file. |
| `normalize.ts` | Tests, suites, hooks, modifiers, skips, `.each` tables, imports, suppression comments. |
| `assertions.ts`, `expr.ts` | What each body checks, with operands, try blocks and promise catches. |
| `body.ts` | What each body does: waits, selectors, steps, data operations, mocks, resources. |
| `helpers.ts` | Functions that contain an assertion, and the module under test. |
| `lexical.ts` | The reduced reading of a file that cannot be parsed. |

### The runner of a file

The first rule that matches wins:

1. The config names it (`framework`, or a `projects` entry).
2. The file imports the framework's module: `@playwright/test`, `vitest`, `@jest/globals`, `node:test`, `@wdio/globals`, `mocha`.
3. The file uses a global only that framework has: `cy.`, `vi.`, `jest.`. For WebdriverIO, `browser.` or `$(` count only when the project declares WebdriverIO.
4. The project has one runner with global `describe` and `it` (Jest, Mocha, WebdriverIO, Cypress), or the file is named `*.cy.*`.

A Jest file and a Playwright file in the same project each get their own runner.

The project's frameworks, which `detect` prints, come from its manifests only: the dependency names in `package.json`, the runner config files, and for node:test, which is built into Node and has no package, a `package.json` script that runs `node --test`. When the manifests name no framework, `detect` says so, and each test file still gets its runner from rules 2 to 4.

### Assertions

An assertion is a chain that starts at `expect(...)` (also `expect.soft`, `expect.poll`, `expect.element`), `assert(...)` or `assert.method(...)`, a Chai `should`, a Cypress `.should('chainer')` or `.and('chainer')`, `sinon.assert`, a supertest `.expect(...)` inside a request chain (kind `status` when the first argument is a status code), or a call that fails the test (`expect.fail()`, `assert.fail()`, `fail()`, a `throw` in the test's own flow). A Cypress chain that ends with `.contains(...)` counts when it is the last command of the test.

Each assertion has:

| Field | How it is decided |
| --- | --- |
| `kind` | From the matcher name, through `MATCHER_KINDS`. A status check needs a number: `expect(res.status()).toBe(404)`. |
| `actual`, `expected` | The operands, with `isLocator`, `isCount` and `isMock`. Names are followed inside one test: after `const rows = page.locator('tr')`, `rows` is a locator. `assignedFrom` holds the call a local variable was assigned from, when the body assigns it once: after `const receipt = await gateway.charge(20)`, the operand `receipt.reference` has `assignedFrom: "gateway.charge(20)"`. It is left out for a variable that is assigned twice, a parameter and a field. |
| `complete` | False for `expect(x);` and `expect(x).toBe;` written as a whole statement. |
| `awaited` | `no` when a Playwright web-first matcher, `expect.poll`, `.resolves`, `.rejects`, `assert.rejects` or an expect-webdriverio matcher on an element is neither awaited nor returned. |
| `guarded` | True inside an `if`, `switch`, ternary, `&&`, loop, `catch` block, or a callback that may never run. Callbacks that always run are listed in `ALWAYS_RUN_CALLBACKS` (`test.step`, a promise `then`, `waitFor`, Cypress `within`). A callback that calls the test's `done` or the `resolve` of a promise the test builds also counts as always run, because the test cannot end without it. |
| `operator` | For a comparison matcher, what the value must be next to the expected one: `>`, `>=`, `<` or `<=`, before `negated` is applied. |
| `reachable` | False after an unconditional `return`, `throw`, `break` or fail call in the same block. |
| `viaHelper` | Set when the test calls a function, a page object method or a custom Cypress command that contains an assertion. |

Helpers are counted one level deep: a helper that only calls another helper does not count. A function that only throws a plain error (`throw new Error('The cart is full')`) is not a helper: that is project code that refuses bad input. A `throw` of an assertion error (`throw new AssertionError(...)`) does count. Helpers from other files come from the helper index. The review builds it from every file it discovers, plus the local files those files import, two steps deep (a spec, its fixtures file, the page objects that file imports), plus `cypress/support/commands`, `e2e` and `index` for Cypress projects. Files found this way are read for helpers only and are not reviewed. An adapter names them through its optional `supportFiles(parsed)` method. Add names by hand with `assertionHelpers` in the config.

### Try blocks and promise handlers

| Case | What is stored |
| --- | --- |
| `try { ... } catch { ... }` | A block of kind `try-catch`. `assertionsInside` counts the assertions in the `try` part, one helper deep. Soft assertions are not counted: they do not throw. `try` with only `finally` is not a block. |
| What the handler does | `handlerRethrows` for a `throw`, `handlerFails` for `done(error)`, `reject(error)` or a fail call such as `expect.fail(...)`, `handlerAsserts` for an assertion. |
| `promise.catch(handler)` | A block of kind `promise-catch` when the handler is a function written in place, `done` or `reject` (`handlerFails`), or one of `console.log`, `console.error`, `console.warn` and `noop`. |
| No block | A handler given by another name (`.catch(reportFailure)`), because its body is not seen, and a handler that returns a value (`.catch(() => false)`, `.catch((e) => e)`), because the test goes on with that value. Cypress chains have no `catch`. |

`catchesAssertionFailures` is always true in JS and TS: a `catch` takes every error.

### Waits, selectors, mocks and resources

| Fact | What counts |
| --- | --- |
| Fixed sleep | `waitForTimeout(n)`, `browser.pause(n)`, `cy.wait(n)`, awaited `sleep`, `delay`, `wait` or `pause`, awaited `setTimeout(n)` from `node:timers/promises`, and `await new Promise((r) => setTimeout(r, n))` when only the timer can end the promise. Sleeps in hooks are stored on the hook (`waits`). |
| Not a sleep | `cy.wait('@alias')`, `waitForResponse`, `waitForURL`, `waitUntil` (kind `condition`), and fake clocks such as `vi.advanceTimersByTime` (kind `fake-timer`). A promise that an event can resolve, with a timer as its time limit, is not a sleep either. |
| Implicit wait | WebdriverIO `browser.setTimeout({ implicit: n })` (kind `implicit-wait-config`). |
| Selector | The first argument of `locator`, `frameLocator`, `$`, `$$`, `waitForSelector`, `querySelector`, `cy.get`, `cy.find`, `page.click(selector)`, and the `getBy...` calls. The strategy (`css`, `xpath`, `id`, `test-id`, `role` and so on) comes from the call or from the text, through `selectorStrategy` in `src/model/selectors.ts`. `.first()`, `.last()`, `.nth(n)` and `.eq(n)` are stored as `positional` on the selector they narrow. |
| Mock | `vi.mock` and `jest.mock` (module), `vi.spyOn`, `jest.spyOn`, `sinon.stub`, `mock.method` (function), `page.route` and `cy.intercept` (network). A module mock that calls `importActual` or `requireActual` is `passthrough`. A mock function stored under a name (`const total = vi.fn(() => 42)`, `api.find = jest.fn()`, `sinon.stub()`, `sinon.fake()`, `mock.fn()`) is a function mock with that name as its target. So is a reply set on a mocked import or on a member: `vi.mocked(pay).mockResolvedValue(...)`, `jest.mocked(pay)...`, `(pay as jest.Mock).mockReturnValue(...)` and `gateway.charge.mockResolvedValue(...)` give a function mock of `pay` or of `gateway.charge` with `stubbedReturn`. `targetsSubject` is false for it when the module under test of the file is known, and null when it is not. |
| Subject | The import whose last part is the test file's own name (`cart.test.ts` and `./cart`), or `rules.QCR-M001.subjectMap` in the config: `{ "tests/cart.*": "../lib/basket" }`. With no subject, `targetsSubject` is `null`. |
| Resource | Spies, fake timers, `vi.stubGlobal`, `vi.stubEnv`, a write to `process.env.X`, `globalThis.X`, `window.X` or `Date.now`, and `launch()`, `newContext()`, `newPage()`. |
| Released | By the matching call in the same test, or in an `afterEach` or `afterAll` hook of the same suite or of a suite around it (a hook at the top of the file covers every test): `mockRestore`, `restoreAllMocks`, `sinon.restore`, `useRealTimers`, `unstubAllGlobals`, `unstubAllEnvs`, `close`, `dispose`, or a second write or `delete` of the same global. Playwright fixtures and Cypress stubs and clocks clean up after themselves (`autoManaged`). |

### When a file cannot be parsed

If the grammar cannot be loaded, or `ERROR` nodes cover more than 30% of the file, the adapter reads the file by lines. It finds tests by their declaration line and their indentation, and inside each test the lines that assert and the fixed sleeps. The file gets `parseStatus: "partial"` and four capabilities: `tests`, `modifiers`, `assertions`, `waits`. Rules that need anything else are skipped for that file. If no test is found either, the file is `failed`.

### Known limits

- There is no type information. A locator kept on a page object (`cartPage.checkoutButton`) is not known to be a locator.
- `const check = expect(x); check.toBe(1);` is not read as an assertion.
- An HTTP call counts as a data operation for `request.*`, `axios.*`, `fetch` and `cy.request`. A client under another name (`api.post(...)`) is not seen.
- Hooks in the model hold assertions, releases, waits, selectors and data operations. A function mock or a try block inside a hook is not stored. Module mocks in hooks are stored as file mocks.
- A spy stored through a chain of stub calls keeps its variable: in `const send = vi.spyOn(mailer, 'send').mockResolvedValue(1)`, `send.mockRestore()` releases it.
- The adapter walks the syntax tree directly and has no `.scm` query files.

### Adding to the vocabulary

Add the name to the right table in `src/adapters/js/vocab.ts`, use it once in a fixture under `fixtures/adapters/js/`, then run `UPDATE_GOLDEN=1 npm test` and check the golden diff. The vocabulary test fails when an entry appears in no fixture.

## The Python adapter (`python`)

The `python` adapter reads pytest and unittest files, with Playwright for Python and Selenium as libraries, through the `python` grammar. It fills every capability of the model. Its files in `src/adapters/python/` have the same names and jobs as those of the `js` adapter above.

- Tests are `test_*` functions and methods. Suites are `Test*` classes and `unittest.TestCase` subclasses, also through a base class in the same file. Setup and teardown functions and methods are hooks, and so is a `@pytest.fixture`, with the code after `yield` as its teardown.
- Skips come from marks and decorators (`pytest.mark.skip`, `skipif`, `xfail`, `unittest.skip` and the others), from `pytestmark`, and from calls in a body (`pytest.skip`, `self.skipTest`).
- Assertions are `assert` statements (their kind comes from the expression), the `self.assert*` methods, `pytest.raises`, Playwright `expect(...)`, mock assert methods, soft checks, snapshot checks, PyHamcrest and assertpy. Functions that hold an assertion are helpers, also in the modules a file imports and in `conftest.py`.
- `conftest.py` and `__init__.py` are support files, read for helpers and fixtures and never reviewed.

What each rule reads in Python is in the "In Python" notes of [rules.md](rules.md).

## The Java adapter (`java`)

The `java` adapter reads JUnit 5, JUnit 4 and TestNG files, with Selenium, REST Assured and Playwright for Java as libraries (Selenide calls are read too), through the `java` grammar. It fills every capability of the model. Its files in `src/adapters/java/` have the same names and jobs as those of the `js` adapter.

- Tests are methods with a test annotation of the framework the file imports (`@Test`, `@ParameterizedTest`, `@RepeatedTest` and the others), and the public methods of a TestNG class that has `@Test` on it. Classes are suites, and `@Nested` classes are nested suites.
- Names are found through imports of one class, of a package, of a static member, or by their full name. The runner of a file is the framework whose test annotation it uses.
- Assertions are those of JUnit, TestNG, AssertJ, Hamcrest, REST Assured, Spring, Mockito `verify`, Playwright for Java and Selenide, with the order of the values each library takes. An assertion failure is an `Error` in Java, so `catch (Exception e)` does not hide one, and `catch (Throwable t)` does.
- The hooks of a base class are joined to the classes that extend it, so a driver that a `BaseTest` quits is not reported as a leak in `LoginTest extends BaseTest`.

What each rule reads in Java is in the "In Java" notes of [rules.md](rules.md).

## The Ruby adapter (`ruby`)

The `ruby` adapter reads RSpec files with the tree-sitter Ruby grammar: `*_spec.rb` and every `.rb` file under a `spec` folder. A file with no example is a support file (`spec_helper.rb`, page objects, helper modules): its methods that hold a check feed the helper index of the project, and it gets no findings. A project is a folder with a `Gemfile`, a `.gemspec` or a `.rspec` file; RSpec, Capybara and Selenium are read from the `Gemfile` and the gemspec as text, and Bundler is never run.

- **Suites and tests.** `describe`, `context`, `feature`, `example_group` (with or without `RSpec.`), and `shared_examples`, `shared_examples_for` and `shared_context`, which are suites of the file that defines them. Examples are `it`, `specify`, `example`, `scenario` and `its`. An example with no block is a to-do. One-liners (`it { is_expected.to be_valid }`) take their code as the title. Examples inside `each`, `times` and the other iterators are one test with `parameterized: loop`, counted when the list is written out.
- **Focus and skip.** `fit`, `fdescribe`, `fcontext`, `fspecify`, `fexample`, `focus`, `fscenario`, `ffeature` and `focus: true` or `:focus` focus. `xit`, `xdescribe`, `xcontext`, `xspecify`, `xexample`, `xscenario`, `xfeature`, the `skip` example method, `skip: 'why'` or `:skip`, and `skip` at the top of an example body skip with no condition. `skip: <expression>`, `if:`, `unless:` and `skip ... if ...` are conditional. `pending` (example, metadata or call) is an expected failure.
- **Hooks.** `before`, `after`, `around`, their `prepend_` and `append_` forms and Capybara `background`, with `:each`/`:example`, `:all`/`:context` and `:suite`. An `around` hook is read as a before-each hook. Stubs set in a `before` hook hold for the examples of that group only.
- **Assertions.** `expect(...)` and `expect { ... }` finished with `to`, `not_to` or `to_not` and a matcher; `is_expected`; the `should` syntax, operators included; Capybara matchers (`have_content`, `have_css`, `have_current_path`, the `have_no_` forms) and `assert_` methods; message expectations (`receive`, `have_received`). `expect(x)` with nothing after it, and `x.should` with no matcher, are not finished. `be > 0` and the other `be` operators are comparisons; `be_x` on an element (`be_visible`) is a page check, and `be_truthy` or `be_nil` on `find(...)` checks only that the element object exists. `expect(response.status).to eq(404)` and `have_http_status(:not_found)` are status checks. `raise ... if` / `unless` is a check whose condition is the check.
- **Guards and reachability.** `if`, `unless`, `case`, the ternary, `&&`/`||`, loops, rescue clauses and the blocks of iterators (`each`, `map`, `select`, `times` and others) are guards. Blocks of other methods (`within`, `aggregate_failures`, `Timecop.freeze`, `using_wait_time`) run once and are not. A statement after `return`, `next` or a plain `raise` is never reached.
- **Errors.** `begin ... rescue`, a `rescue` clause of an example block, and the `rescue` modifier are try blocks. A failed RSpec expectation derives from `Exception`, not `StandardError`, so it is caught by `rescue Exception` or by naming `RSpec::Expectations::ExpectationNotMetError` (or the mocks and Minitest failure classes), and not by a bare `rescue`. A failed Capybara `assert_` method raises `Capybara::ExpectationNotMet`, a `StandardError`, so a bare `rescue` or `rescue StandardError` catches it. A handler that calls `raise`, `fail` or `retry` passes the failure on.
- **Waits and selectors.** `sleep` is a fixed wait (seconds, shown as milliseconds); `implicit_wait =` is the Selenium implicit wait. Capybara finders and matchers that take a selector (`find`, `all`, `first`, `within`, `has_css?`, `have_css`, `have_xpath`) are read with their selector type (CSS by default), and Selenium `find_element(s)` with its locator type. `all(...)[n]`, `find_elements(...)[n]` and `first(...)` are picks by position. `first` and `all` count only on the page, not on a Ruby list.
- **Mocks.** `allow(...)`, `allow_any_instance_of(...)` and `expect(...).to receive` are stubs, with a fixed reply when they use `and_return`, `and_raise`, `and_yield`, `and_throw`, `and_invoke`, `receive_messages` or a block, and passthrough with `and_call_original`. `double`, `instance_double`, `class_double`, `object_double` and the spies are doubles. The class under test is the constant of the outermost group, so `instance_double(Cart)` in `RSpec.describe Cart` replaces it, and a stub on `subject`, `described_class` or a `let` built with `described_class.new` stubs it. WebMock `stub_request(:any, /.*/)` answers every request.
- **Resources.** `Selenium::WebDriver.for`, `Timecop.freeze` and `Timecop.travel` without a block, `Tempfile.new`, `Tempfile.create` and `File.open` without a block, and `ENV['X'] =` are taken. They are given back by `quit`, `close`, `close!`, `unlink` or `delete` on the same name, `Timecop.return`, `ENV.delete` or setting the variable again, in the example or in an after hook around it. `stub_const` and `ClimateControl.modify` restore themselves. Global hooks in `spec_helper.rb` (`config.after`) are not seen. Rack::Test calls `post`, `put`, `patch` and `delete` with a path are HTTP data operations.

Minitest files (`test/**/*_test.rb`) are not read by the Ruby adapter in this release. The generic adapter still lists them, so `--llm` reviews them, as before. In general, a file whose extension a static adapter owns but that does not match that adapter's test file globs goes to the generic adapter when its name looks like a test.

## The Robot Framework adapter (`robot`)

The `robot` adapter reads `.robot` files with a line parser. There is no grammar: a test is a name at the left margin under a `Test Cases` or `Tasks` section (any spelling Robot accepts), and the rows under it are the body; `...` rows continue the row above. User keywords come from the file and from every `Resource` it imports, at any depth, read from the folder of the importing file or from the project root (`${CURDIR}` is that folder; other variables are not guessed). A user keyword checks something when its name has the word `should` or when it calls a check, through any number of keywords; names with `${...}` parts match calls the way Robot matches them. `Run Keyword` and its variants are opened, `Run Keyword If` counts as a condition, and `Run Keyword And Ignore Error` or `Run Keyword And Return Status` is a try block that hides the failure unless the result is read later. With `Test Template` or `[Template]`, the rows are data and the test checks what the template keyword checks. `Sleep` is a fixed wait. `Open Browser` without a close in the test, its teardown or a file teardown (also through a user keyword) is a driver that is not released. `[Tags]`, `Test Tags` and `Force Tags` with `robot:skip` skip; `Skip` inside an IF and `Skip If` are conditional. A locator argument (`xpath=`, `css=`, `id=`, `text=`) is a selector.

## The Go adapter (`go`)

The `go` adapter reads `_test.go` files with the `go` grammar. A test is `func TestX(t *testing.T)` (the letter after `Test` is not lower case), and a `Test` method with no parameters on any type is a test of a testify suite named after that type; `SetupSuite`, `SetupTest`, `TearDownTest` and the other suite methods are its hooks. A test whose `t.Run` subtests all have a name written out is a suite of those subtests, and what the parent does around them is a hook. Subtests in a loop, and a loop over rows written out in the test with a check of each row, make a table test (`parameterized`, source `table`). `TestMain` is a hook of the whole package. Benchmarks, examples and fuzz targets are not tests, and a test that only calls `suite.Run` is not one either.

A check is a fail call (`t.Error`, `t.Errorf`, `t.Fatal`, `t.Fatalf`, `t.Fail`, `t.FailNow`), a testify `assert` or `require` call (also through `assert.New(t)`, `s.Require()` and the suite itself), a gomock `EXPECT()` that is not `AnyTimes()`, a testify mock `Assert*` call, or a helper that checks a value. The `if` right around a fail call is the check: its condition gives the operands and the kind (`if got != want` is an equality check, `if err == nil` expects an error, `if len(x) < 0` is a count that is never below zero), so the call is not guarded by it. `want := got` makes `want` the same value as `got`. `time.Sleep` and `<-time.After(d)` of the test itself are fixed waits; a sleep in a handler or a goroutine the test starts is what that code does. `httptest` servers, `sql.Open`, `net.Listen`, gRPC connections, `os.Create`, `os.MkdirTemp` and `os.Setenv` must be given back by `Close`, `defer`, `t.Cleanup`, `os.RemoveAll`, `os.Unsetenv` or an after hook; `t.Setenv` and `t.TempDir` are managed by the testing package. A `//go:build` line makes every test conditional, with the tag as the reason. With no syntax tree, the lexical scanner finds the tests, the lines that check and the fixed sleeps.

## The C#/.NET adapter (`dotnet`)

The `dotnet` adapter reads `.cs` files with the tree-sitter C# grammar. A project is the folder of a `.csproj`; its package references name the frameworks (NUnit, xUnit, MSTest, Playwright for .NET, Selenium). A `.sln` or `Directory.Packages.props` is a project only when no `.csproj` is at or below it, and `bin/` and `obj/` are left out. The runner of a file comes from its test attributes (`[Test]`, `[TestCase]`, `[Fact]`, `[Theory]`, `[TestMethod]`, `[DataTestMethod]`), so a file that gets `NUnit.Framework` from a global using is still read as NUnit. A file with no test attribute is a support file: its methods that assert are helpers, and a page object in another folder is found through the usings of the file (`using Shop.E2E.Pages;` in `Shop.E2E` is the `Pages` folder).

Classes are suites, nested classes are nested suites. Hooks are `[SetUp]`, `[TearDown]`, `[OneTimeSetUp]`, `[OneTimeTearDown]`, `[TestInitialize]`, `[TestCleanup]`, `[ClassInitialize]`, `[ClassCleanup]` and the assembly ones, and in xUnit the constructor, `Dispose()`, `InitializeAsync()` and `DisposeAsync()`. `[TestCase]`, `[InlineData]` and `[DataRow]` are cases written out; `[TestCaseSource]`, `[MemberData]`, `[ClassData]` and `[DynamicData]` take them from a member. `[Ignore]`, `[Explicit]` and `[Fact(Skip = "...")]` skip; `[Platform]`, `[OSCondition]`, `SkipUnless`/`SkipWhen`, `Assume.That`, `Skip.If` and a skip call inside an `if` are conditions. `Assert.Ignore`, `Assert.Inconclusive` and `Assert.Skip` at the top of a body skip the test.

Checks are the methods of `Assert`, `ClassicAssert`, `StringAssert` and `CollectionAssert` (the expected value first), NUnit `Assert.That` with a constraint (`Is.Not.Null`, `Has.Count.GreaterThanOrEqualTo(0)`), FluentAssertions after `.Should()` (a chain that stops there checks nothing), Shouldly, Playwright `Expect(...)` matchers, which must be awaited, Moq `Verify` and NSubstitute `Received()` (which must name a call), Verify snapshots and `EnsureSuccessStatusCode()`. The async asserts of xUnit and MSTest must be awaited; those of NUnit block. In C# a failed assertion is an exception that derives from `Exception`, so `catch (Exception)`, a bare `catch` and a catch of the assertion exception of the framework hide it; a `when` filter, a rethrow or `Assert.Fail` in the handler does not. `Thread.Sleep`, an awaited `Task.Delay` and `WaitForTimeoutAsync` are fixed waits. A driver made with `new ChromeDriver()` and the like, a browser, context or page that Playwright opens, and an environment variable that is set, must be given back in the test, in a teardown of its class, or with `using`. The class under test is the name of the test class without `Tests` or `Test`, and a mock of it, or of `I` and its name, replaces the code under test.

## The PHP adapter (`php`)

The `php` adapter reads `.php` files with the tree-sitter PHP grammar (`php_only`, since test files are plain PHP). Test files are `*Test.php` anywhere and every `.php` file in a `tests`, `Tests` or `test` folder, without `vendor/`. A project is a folder with a `composer.json`, or with `phpunit.xml` or `phpunit.xml.dist` when there is none above it; PHPUnit (also through `laravel/framework`) and the browser libraries (`php-webdriver/webdriver`, `symfony/panther`, `laravel/dusk`) are read from `require` and `require-dev`. Composer and PHP are never run. A file with no test class is a support file (`tests/TestCase.php`, traits, page objects): its methods that assert are helpers, and a page object in another folder is found through the `use` statements of the file, with the usual Composer folders (`src/`, `app/`, `tests/`). A Pest file (`it(...)`, `test(...)`) and a Codeception Cest class are listed for the LLM review with `parseStatus: "llm-only"` and get no static finding.

- **Tests and hooks.** A test class is a non-abstract class that extends another class or ends in `Test`. Its tests are public, non-static methods named `test...`, or marked `#[Test]` or `@test`; `#[TestDox]` and `@testdox` give the title. Hooks are `setUp`, `tearDown`, `setUpBeforeClass`, `tearDownAfterClass`, the `#[Before]`, `#[After]`, `#[BeforeClass]` and `#[AfterClass]` attributes and the `@before`, `@after`, `@beforeClass` and `@afterClass` tags. Hooks of a base class in another file are not read.
- **Cases and skips.** `#[DataProvider]`, `#[DataProviderExternal]` and `@dataProvider` take their cases from a method (counted when it returns an array or yields them one by one); `#[TestWith]`, `#[TestWithJson]` and `@testWith` lines are cases written out. `markTestSkipped()` and `markTestIncomplete()` (a to-do) skip the test; under an `if` they are a condition, and so are the `#[Requires...]` attributes and `@requires`. In `setUp()` they switch off the whole class. What follows a skip is not reported as unreachable.
- **Assertions.** PHPUnit assertions on `$this`, `self::`, `static::` and `Assert::` take the expected value first; `assertGreaterThan($limit, $actual)` checks `$actual > $limit`. `assertTrue($a >= 0)` is read as the comparison it holds, and `assertThat` as its constraint (`logicalNot` turns it around). `fail()`, `expectException()` and its kin, `expectOutputString()`, and `expectNotToPerformAssertions()`, `addToAssertionCount()` and `#[DoesNotPerformAssertions]` (a test that only checks that nothing throws) count. Every `assert...` call of a chain on another object is a check on its own line: Laravel responses (`assertOk()`, `assertStatus(404)` and the other status checks give their code), Dusk browsers, Panther, Symfony and page objects. Laravel console expectations (`expectsOutput()`), fakes (`Mail::assertSent()`), Codeception tester checks (`$this->tester->seeInDatabase()`), PHPUnit mock expectations with a count (`expects($this->once())`; `any()` checks nothing), Mockery counts (`once()`, `times(2)`, `never()`), `shouldNotReceive` and spy checks, Prophecy `shouldBeCalled()` and spatie snapshots are checks too. `if ($a !== $b) { $this->fail(...); }` is a check, not a guarded one. Code after `return`, `throw`, `exit` or `fail()` is never reached.
- **Guards.** `if`, `switch`, `match`, the ternary, `&&`, `||`, `??`, loops and closures guard a check. A `foreach` over a written array, and the callbacks of Dusk `browse()`, `with()`, `within()` and `tap()`, always run.
- **Errors.** PHPUnit's `AssertionFailedError` is an `Exception` (through `RuntimeException`), so `catch (Exception)`, `catch (RuntimeException)`, `catch (Throwable)` and a catch of the PHPUnit failure classes hide it. The class name is read the way PHP reads it: `catch (Exception $e)` in a namespace with no `use Exception;` names a class of that namespace and catches nothing. A rethrow, `fail()` or an assertion in the handler passes the failure on.
- **Waits and selectors.** `sleep()` (seconds), `usleep()` (microseconds), `time_nanosleep()` and Dusk `pause()` are fixed waits; `implicitlyWait()` is the implicit wait of php-webdriver, in seconds; `wait()->until()` and the `waitFor...` and `waitUntil...` methods of Dusk and Panther wait for a condition. `WebDriverBy` locators, DomCrawler `filter()` and `filterXPath()`, and the selector argument of Dusk methods are selectors (`@name` is a `dusk` attribute, a test id), in files that import php-webdriver, Dusk or Panther. `[2]` on a list of elements, also through a variable, and `eq(2)`, `first()` and `last()` are picks by position.
- **Mocks.** `createMock`, `createStub`, `createConfiguredMock`, `getMockBuilder`, `prophesize`, `Mockery::mock` and Laravel's `$this->mock()` replace a class; `createPartialMock`, `getMockForAbstractClass`, `createTestProxy`, `onlyMethods`, `makePartial` and spies keep the real code. `method('x')->willReturn(...)`, Mockery `shouldReceive('x')->andReturn(...)` and Prophecy `->x()->willReturn(...)` give a method a fixed reply. The class under test comes from `#[CoversClass]`, `@covers` or the test class name without `Test`; a mock of it, or of its `Interface` or `Contract`, replaces the code under test. `Http::fake()` with no pattern, or with `*`, answers every request.
- **Resources.** `RemoteWebDriver::create()`, `ChromeDriver::start()` and Panther's `Client::create...Client()` must be quit or closed in the test, a `finally` or a teardown of the class; `createPantherClient()` is closed by Panther. `putenv('X=1')` and `$_ENV['X'] =` are put back by `putenv('X')`, `unset()` or a write in a teardown; `set_error_handler()` by `restore_error_handler()`; `fopen()` by `fclose()`. Laravel requests (`post`, `postJson`, `put`, `delete` and the like) and HTTP clients are data operations, except in a class that uses `RefreshDatabase`, `LazilyRefreshDatabase`, `DatabaseTransactions`, `DatabaseMigrations` or `DatabaseTruncation`.

With no syntax tree, the lexical scanner finds the test methods, the lines that check, the skips and the fixed sleeps.

## The Kotlin adapter (`kotlin`)

The `kotlin` adapter reads `.kt` files with the tree-sitter Kotlin grammar (`@tree-sitter-grammars/tree-sitter-kotlin`). It reads `*Test.kt`, `*Tests.kt`, `*Spec.kt`, `*IT.kt`, and every `.kt` file under `src/test`, `src/<target>Test` (`commonTest`, `jvmTest`, `androidTest`, `androidUnitTest`, `integrationTest`), `test/` and `tests/`. A file with no test annotation and no Kotest spec is a support file: its functions that check something, top-level ones included, are helpers. Kotlin scripts (`.kts`) stay with the generic adapter. A project is a Gradle or Maven build folder that uses Kotlin, by its build files (`kotlin("jvm")`, `org.jetbrains.kotlin`, `kotlin-maven-plugin`, a Kotlin plugin alias) or by its `.kt` files. Such a folder is one project, reported by the Kotlin adapter with Java as a second language when it has Java files too, and its Java test files belong to it; the Java adapter still reads them.

The vocabulary of JUnit 5, JUnit 4, TestNG, AssertJ, Selenium, REST Assured and Mockito is the Java adapter's: `src/adapters/kotlin/vocab.ts` imports those tables and adds what is Kotlin's own.

- **JUnit and kotlin.test.** Classes are suites, and `@Nested` or `inner` classes are nested suites. Tests are `@Test`, `@ParameterizedTest` (cases counted from `@ValueSource` and `@CsvSource`), `@RepeatedTest` and the others of Java, and `kotlin.test.Test`, whose runner is the JUnit of the project. Hooks are the JUnit annotations, also on `@JvmStatic` functions in a `companion object`, and `@BeforeTest`/`@AfterTest` of kotlin.test. `@Disabled`, `@Ignore` and `@Test(enabled = false)` skip; the `@EnabledOn...`/`@DisabledIf...` annotations and `assumeTrue` are conditions. Backtick names are titles; `@DisplayName` wins. A body written as `= runTest { ... }` or `= runBlocking { ... }` is read through its lambda.
- **Kotest.** A class that extends `FunSpec`, `StringSpec`, `DescribeSpec`, `BehaviorSpec`, `ShouldSpec`, `WordSpec`, `FreeSpec`, `FeatureSpec`, `ExpectSpec` or `AnnotationSpec` is a spec, read from the lambda it is given or from its `init` blocks. Groups are `context`, `describe`, `given`, `when`, `and`, `feature`, `"name" - { }` and `"name" should { }`; tests are `test`, `it`, `then`, `should`, `expect`, `scenario` and `"name" { }`. An `x` in front (`xtest`, `xit`, `xdescribe`) or a name that starts with `!` skips; an `f` in front (`ftest`, `fit`, `fdescribe`, `fcontext`) or a name that starts with `f:` focuses. `.config(enabled = false)` skips, and `enabled = <expression>`, `enabledIf` and `enabledOrReasonIf` are conditions. `withData(...)` is one data-driven test. `beforeTest`, `beforeEach`, `beforeAny`, `beforeContainer`, `beforeSpec` and their `after` forms are hooks, as calls or as overridden functions.
- **Assertions.** JUnit and kotlin.test `assert...` calls (`assertEquals(expected, actual)`, `assertIs<T>(x)`, `assertContains(items, x)`, `assertFailsWith<T> { }`, `assertThrows<T> { }`, `expect(x) { }`, `fail(...)`), Kotest matchers, infix (`total shouldBe 3`) or called on the value (`items.shouldBeEmpty()`), with `shouldNot` turning them around, `shouldThrow<T> { }` and the other throw matchers, AssertJ, AssertK, Truth and Strikt chains (a chain with no check after `assertThat(x)` checks nothing), REST Assured checks after `then()`, MockK `verify { }`, `coVerify { }` (with `exactly = 0` or `inverse = true` as a check that a call did not happen) and `confirmVerified(...)`, Mockito `verify(mock).call()`, Espresso `check(matches(...))`, helpers, and functions whose name starts with `assert` (Compose `assertIsDisplayed()`). `assertSoftly { }` holds soft checks. `if`, `when`, `&&`, `||`, `?:`, loops and lambdas such as `forEach` and `map` guard a check; lambdas that always run once (`assertAll`, `assertThrows`, `withClue`, `forAll`, `checkAll`, `eventually`, `runTest`, `apply`, `let`, `runCatching`) do not. A check after `return`, `throw` or `fail(...)` is never reached.
- **Errors.** A failed assertion is an `Error` on the JVM, so `catch (e: Exception)` does not hide it, and `catch (e: Throwable)`, `catch (e: Error)` and `catch (e: AssertionError)` do, unless the handler throws or fails again. `runCatching { }` around a check hides it too, unless the result is thrown again (`getOrThrow()`, `onFailure { throw it }`) or checked, there or later.
- **Waits and selectors.** `Thread.sleep`, `TimeUnit.X.sleep` and `delay(...)` are fixed waits, with `2.seconds` and `Duration.ofSeconds(2)` read as milliseconds; `delay` inside `runTest { }` runs on virtual time and is not one. `implicitlyWait` is the Selenium implicit wait; `WebDriverWait(...).until`, `waitFor...` and Kotest `eventually` wait for a condition. Selenium `By.xpath`, `By.cssSelector` and the other `By` locators are selectors, and `findElements(...)[n]` or `.get(n)` is a pick by position.
- **Mocks.** `mockk<T>()`, `mockkClass`, `spyk` (passthrough) and Mockito `mock<T>()` and `spy`, and properties marked `@MockK`, `@RelaxedMockK`, `@SpyK`, `@Mock` or `@Spy`, are mocks of a class. `every { x.call() } returns ...`, `coEvery`, `answers`, `returnsMany` and Mockito `whenever(...).thenReturn(...)` are stubs with a fixed reply; `callOriginal` and `thenCallRealMethod` keep the real code. The class under test is the name of the test class without `Test`, `Tests`, `IT` or `Spec`; `@InjectMockKs` marks the real object.
- **Resources.** `ChromeDriver()` and the other drivers of Java must be quit in the test, in an after hook of their class or spec, or used inside `.use { }`. `System.setProperty` must be cleared or set back. `mockkStatic`, `mockkObject` and `mockkConstructor` stay until `unmockkStatic`, `unmockkObject`, `unmockkConstructor` or `unmockkAll`. REST Assured `post`, `put`, `patch` and `delete` after `given()` are HTTP data operations.

## Gherkin and Cucumber

The `gherkin` adapter reads `.feature` files with a line parser; there is no grammar. It reads the English keywords: `Feature` (and `Business Need`, `Ability`), `Rule`, `Background`, `Scenario` (and `Example`), `Scenario Outline` (and `Scenario Template`), `Examples` (and `Scenarios`), the steps `Given`, `When`, `Then`, `And`, `But` and `*`, tags, comments, data tables and doc strings. A file with `# language:` set to anything but `en` is not read and gets `QCR-X001`, and so does a file with a line out of place, as Cucumber refuses it too.

- **Tests and suites.** Each scenario is a test of kind `scenario`, inside the suite of its feature and of its rule. The steps of the feature's Background, then those of the rule's Background, are part of every scenario under them. A Scenario Outline is one test, parameterized by the rows of its Examples (source `examples`); an outline whose Examples have no rows runs nothing and is reported as skipped. The span of a scenario starts at its first tag line.
- **Tags.** `@only` and `@focus` focus, `@skip`, `@ignore` and `@wip` skip, `@fixme` is fixme and `@fail` an expected failure, in any case. Tags on the feature or a rule mark that suite; tags on an Examples block mark those rows only.
- **Step definitions.** The step definitions of a feature file are those in every file under the folder of its project, whatever the review covers: `features/step_definitions/`, `features/steps/`, `src/test/java/.../steps/`, `tests/step_defs/` and `conftest.py` are all found. Each file is read by the adapter of its language, which hands over the pattern, how to read it, the file and place, and what the body checks: Cucumber.js and playwright-bdd `Given('...', fn)`, `When(/.../, fn)`, `defineStep`, `createBdd()` and the `@Given('...')` decorator (any keyword matches); behave `@given('...')`, `@step` and `use_step_matcher('re')`, and pytest-bdd `@given(parsers.parse(...))`, `parsers.re`, `parsers.cfparse` and plain text (the keyword must match); Cucumber-JVM `@Given("...")` from `io.cucumber.java.en` and the `io.cucumber.java8` lambdas (any keyword matches); Cucumber-Ruby `Given('...') do ... end` and `When(/.../) do |x| ... end` with `Then`, `And`, `But` and `Step` (any keyword matches), where RSpec expectations, Capybara matchers, Minitest `assert_*` and `refute_*` and `raise ... if` are checks; Reqnroll and SpecFlow `[Given("...")]`, `[When(@"...")]`, `[Then]` and `[StepDefinition]` on the methods of a `[Binding]` class, async ones included, with the checks the C# adapter knows (NUnit, xUnit, MSTest, FluentAssertions, Shouldly). Reqnroll and SpecFlow match by keyword (`[StepDefinition]` takes any); a C# pattern that starts with `^` or ends with `$` is a regular expression, one with a `{type}` parameter a Cucumber expression, and any other a regular expression; `[When]` with no text takes the step from the method name (`When_I_add_P0_items`). The page objects and world classes those files import are read for helpers, like those of a test; for Cucumber-Ruby, which loads every Ruby file under `features/`, those are all read. A pattern that is not written out (a constant) might match any step, so the project is handled as one with a pattern that cannot be read.
- **Matching.** Cucumber expressions with `{int}`, `{float}`, `{word}`, `{string}`, `{}`, the Java number types, optional text `(s)`, alternatives `a/b` and `\` escapes; a custom parameter type matches any text. Regular expressions are searched for in the step in Cucumber.js and Ruby, matched from the start in Python, and matched whole in Java and C#. The `parse` format of behave and pytest-bdd (`{name}`, `{count:d}`, `{price:f}`) and plain text match the whole step. An outline step is matched once per row, with its `<placeholders>` filled in. A step that matches two definitions is linked to both.
- **Checks.** A scenario's assertions are those of the definitions its steps match, placed on the step in the feature file; `linkedSteps` lists where the definitions are, and each step says how many definitions it matched. A definition that returns `'pending'`, raises `NotImplementedError`, throws `PendingException` or `PendingStepException`, calls `pending` (Ruby) or `ScenarioContext.Pending()` makes the scenario skipped, with the step as the reason.
- **No step definitions.** When the project has no step definition at all, or one whose pattern cannot be read, the file has no `assertions` and no `linked-steps`, so `QCR-A001` and `QCR-G001` are skipped for it rather than reporting every scenario.
- **Rules.** Only `QCR-A001`, `QCR-F001`, `QCR-F002`, `QCR-D001`, `QCR-N001`, `QCR-G001`, `QCR-X001` and `QCR-X002` run on a feature file; the other rules are about code, which is in the step definition files. Two scenarios with the same steps, tables and doc strings are copies.

A Cucumber-Ruby project (a `Gemfile` that names `cucumber`) with no RSpec file, and a Reqnroll or SpecFlow project (a `.csproj` that references them) with no C# test file, are Gherkin projects only. The code-behind SpecFlow writes for a feature file (`*.feature.cs`) is never a C# test file.

Not yet: Kotlin step definitions, Cucumber hooks (`Before`, `After`) and the Gherkin dialects other than English are not read.

## The Postman adapter (`postman`)

The `postman` adapter reads Postman collections (format v2.0 and v2.1) with a small JSON reader of its own that keeps the line and column of every value, and parses the scripts in `event[].script.exec` with the tree-sitter JavaScript grammar. `exec` can be a list of lines or one string; every position in a script is mapped back to the line of its `exec` element in the JSON file, and to the column inside that line, through escapes such as `\"`. Newman is never run.

**Which files.** Collections are `.json` files. The adapter looks at `**/*collection*.json` (`Shop API.postman_collection.json`, `shop.collection.json`) and at every `.json` file in a `postman` or `collections` folder, and reviews a file only when it is a collection: its name ends in `.postman_collection.json`, or its `info.schema` names `getpostman.com/json/collection`. Environments (`*.postman_environment.json`), globals, files under `environments/`, `data/` and `newman/` (Newman reports), and `package.json` are left out, and any other JSON file in those folders is passed over. A collection with another name or in another folder is added with `include`, or with `include` in a `projects` entry. A collection wrapped by the Postman API (`{ "collection": { ... } }`) is read too; a v1 collection (`requests`, `order`) is not, and a file named like a collection that holds none gets `QCR-X001`.

**Projects.** A folder whose `package.json` has `newman` in its dependencies or runs `newman run` in a script is a project. Such a `package.json` with no JS test runner is not a JS project. A folder of exported collections with no `package.json` above it is a project too.

**The model.** Folders are suites and requests are tests of kind `request`, titled by their folders and name (`Orders > Create order`). A request starts at its `"name"` key. The checks of a request are those in its Tests and Pre-request scripts: a `pm.expect(...)` chain (the chai words of the JS adapter; a chain that stops before a check, such as `pm.expect(x).to.be`, is never finished), a `pm.response.to...` check (`have.status(200)`, `be.ok`, `be.success`, `not.be.error`, `have.header(...)`, `have.jsonBody(...)`, `have.jsonSchema(...)` and the other status classes), `pm.expect.fail(...)`, a `throw` in the script, and the old `tests["name"] = expression`. A comparison inside `pm.expect(a === b).to.be.true` is read as that comparison. `pm.response.code` and `responseCode.code` are status values. A `pm.test` with no check in it always passes and is an assertion that is never finished. A function of the collection that holds a check is a helper; a call by a bare name to a function no script of the collection defines (one loaded with `eval`) counts as a check, because it cannot be seen.

**Collection and folder scripts** are hooks of the requests below them. A check in the test script of the collection or of a folder runs after every request below it, so it counts for each of them: a request with no test script of its own under such a script is not reported by `QCR-A001`. A `pm.test` there with no check in it does not count. A condition in such a script picks requests by name, so its checks are not counted as conditional for one request.

**Guards, waits, skips.** An `if`, a `switch`, a loop, `?:`, `&&`, and a callback (`forEach`, lodash `_.each`, `pm.sendRequest`, `setTimeout`) guard a check; a callback that calls the `done` of its `pm.test` always runs. A `try` with a `catch` catches every failed check. `setTimeout(fn, ms)` and an empty loop on the clock (`while (Date.now() - start < 3000) {}`) are fixed waits. `pm.execution.skipRequest()` outside a condition in a Pre-request script skips the request; in a folder script it skips the folder, in the collection script every request. A request whose only checks are `pm.test.skip(...)` is skipped too. `postman.setNextRequest(...)` changes the order of the run and is not read as a skip. An event with `"disabled": true` is not read.

**Not read in this release.** Selectors, mocks, resources and data operations (`QCR-S001`, `QCR-M001` and `QCR-C001` do not run), a `try` in a collection or folder script, and a check in one `pm.test.skip` of a request that also has other checks. Suppression is config-only: JSON has no comments, and a comment in a script is part of the script, not a suppression (see [rules.md](rules.md#suppressing-a-finding)).

## The performance script adapter (`perf`)

The `perf` adapter reads k6 scripts with the JavaScript and TypeScript grammars of the JS adapter, and JMeter test plans (`.jmx`) with a small XML reader of its own. A `.js` or `.ts` file is a k6 script when it imports `k6` or a `k6/...` module. Discovery opens the files in the usual k6 folders (`k6/`, `load/`, `loadtest/`, `loadtests/`, `load-test/`, `load-tests/`, `perf/`, `performance/`, `stress/`, `soak/`, `scenarios/`, `scripts/`), files named `*.k6.js` or `*.k6.ts`, and every file the JS adapter would read, and looks at the first 32 KB for such an import: a k6 script goes to `perf`, any other file goes on to the JS adapter as before. A k6 script elsewhere is reviewed when its path is named, or with an `include` in the config. A folder is a k6 project when its `package.json` installs `@types/k6` or `k6`, or a script runs `k6 run` or `k6 cloud`; such a `package.json` with no JS test runner is not also a JS project. Many k6 projects have no manifest, and their scripts are reviewed all the same.

A test is a scenario function (`load-scenario`): the default function when there are no scenarios or a scenario has no `exec`, and each exported function a scenario names with `exec`. When the scenarios cannot be read (`steady('home', 30)`), every exported function is one, except `setup`, `teardown` and `handleSummary`. `setup` and `teardown` are hooks. Each named check of `check(value, { ... })` is an assertion, read from the predicate like an expect: `r.status === 200` is a status check, `r.json('items').length >= 0` a count that is never below zero, `() => true` and `(r) => r.status = 200` a fixed value, `(r) => r` and `(r) => r.status !== undefined` on a response a value that is always there. A predicate that is async, or gives back an unawaited browser call such as `isVisible()`, is not awaited by k6's `check`, so it always passes; the `check` of jslib k6-utils waits for it when the call is awaited. Each threshold in `options.thresholds` is an assertion of every scenario it covers (a `{scenario:name}` tag limits it to that one; a threshold on `checks` counts only where the scenario has checks), because a threshold is what makes a k6 run fail. A function that calls `check`, in the file or in a module it imports, is a helper, and `fail()` or a `throw` in the scenario is a check written by hand. `sleep()` is pacing, never a hard wait. In a `k6/browser` script, `page.waitForTimeout()` is a fixed wait, `waitForSelector`, `waitForNavigation`, `waitForLoadState`, `waitForFunction` and `waitFor` are waits for a condition, and the selectors of `locator`, `$`, `$$`, `waitForSelector` and page actions such as `page.click(selector)` are read, so `QCR-S001` runs on browser scripts only. When `options` come from another module or a spread, the thresholds are unknown, so the file has no assertion facts and the assertion rules and `QCR-K001` are skipped with that reason.

JMeter test plans are read by `src/adapters/perf/xml.ts`, a small XML reader: there is no prebuilt WebAssembly build of the tree-sitter XML grammar on npm. JMeter writes plans itself, so the reader knows elements, attributes, text, CDATA, comments, the XML declaration and other processing instructions, a DOCTYPE line and the XML entities, and keeps the line and column of each element. A plan that is not well formed, or whose root is not `jmeterTestPlan`, is not reviewed and gets `QCR-X001`. A folder that holds `.jmx` files is a JMeter project, unless a folder above it is one, and so is a folder whose `pom.xml` uses the JMeter Maven plugin.

In a plan, each element's children are in the `hashTree` after it. A thread group is a `load-scenario` test (`ThreadGroup` and the Concurrency, Ultimate and Arrivals thread groups of the plugins); `enabled="false"` skips it, with its Comments field as the reason. setUp and tearDown thread groups are hooks. An assertion, a timer or a CSV Data Set counts for the thread group it is under, and one at the top of the plan for every thread group. A disabled element and everything below it is left out. The assertions are read like expects: a Response Assertion on the response code is a status check, its match bits give equality, containment and negation, and with no pattern it checks nothing; a JSON Assertion is a check of a path, of its value, or of null; a Duration Assertion compares the time with its limit; a Size Assertion compares the size, so `>= 0` cannot fail; a JSR223 or BeanShell assertion checks something only when its script can mark a failure (`AssertionResult.setFailure`, `setError`, a `throw`, a Groovy `assert`, `Failure = true`), and one that reads `prev.getTime()`, `getLatency()` or `getConnectTime()` is a duration check. XPath, XPath2, JMESPath, MD5 and the old plugin JSON assertion count as checks. Under an If, While, ForEach, Switch, Random, Throughput or Interleave controller an assertion is conditional, and after a Flow Control Action that stops the thread, restarts the loop, starts the next iteration or breaks the loop it is never reached. Timers and a Flow Control pause are pacing. An AutoStop listener with an error rate or a response time is a run-level limit, like a k6 threshold. The body hash of a thread group is its settings and everything below it, without its own name, so a copy that was only renamed is a duplicate, while two groups with different numbers of threads are not. JMeter drops XML comments when it saves, so plans have no suppression comments: use `suppressions` in the config.

## The generic adapter (`generic`)

The `generic` adapter takes every test file in a language with no static adapter. It has no grammar. A file is listed with `parseStatus: "llm-only"` and `QCR-X003`, and the LLM review is the only review for it, unless a `generic` entry in the config gives line patterns. Then the lexical scanner finds its tests and four rules run at low confidence. See [languages.md](languages.md).

## Adding a language adapter

A new adapter turns files of a new language into the same model, so the universal rules work on that language without a change. These are the steps, and the checks a pull request for an adapter must pass. `CLAUDE.md` in the root of the repo has the same list as standing rules.

1. **The grammar.** Add the tree-sitter grammar of the language to `grammars/manifest.json` and run `node scripts/build-grammars.mjs` (see [Vendored grammars](#vendored-grammars)). Only MIT, Apache-2.0 and BSD grammars may be vendored. A language with a simple line format (Gherkin, Robot Framework) or a data format (Postman JSON) can use a small parser of its own instead.
2. **The folder.** Make `src/adapters/<id>/` with the same files as the existing adapters: `detect.ts` (the profile: id, tier, languages, extensions, frameworks, default include globs, `detectProject`), `vocab.ts` (every framework name the adapter knows, as data tables), `normalize.ts`, `adapter.ts`, and what else you need. The interface is `LanguageAdapter` in `src/adapters/types.ts`.
3. **Register it.** Add the profile to `builtinProfiles` and the adapter to `builtinAdapters` in `src/adapters/index.ts`, before `generic`. Take its extensions out of `GENERIC_LANGUAGES` in `src/adapters/generic/languages.ts`, so its files no longer go to the generic adapter.
4. **Capabilities.** Declare only the capabilities your `normalize` fills in reliably. The engine skips every rule whose needs are not met, and a test fails when a declared capability is never filled in any golden model. When you are not sure of a fact, leave it `null` or leave the capability out.
5. **Language facts stay in the adapter.** A universal rule in `src/rules/` reads only the model and never imports tree-sitter or an adapter. If a rule seems to need a change for the new language, fix the normalization first; explain any rule change in the pull request.
6. **Fix texts.** Add the fixes and the bad and good examples of each rule, in the idioms of the language, to `src/rules/fix-text.ts`.
7. **Tests and fixtures:**
   - Golden models: files in `fixtures/adapters/<id>/<framework>/`, each with a `*.model.json` that `UPDATE_GOLDEN=1 npm test` writes. Check and explain every golden diff.
   - Every entry in `vocab.ts` appears in at least one golden fixture. The vocabulary test checks this.
   - Rule fixtures: at least 3 bad and 3 good files per rule that applies, in `fixtures/rules/<rule-id>/<language>-<framework>/{bad,good}/`. Mark each expected finding with an `expect: QCR-xxxx` comment in the comment syntax of the file. Good files must give no finding from any rule.
   - Detection: a small project with the manifest files of the language in `fixtures/projects/`.
   - Robustness: a file with a syntax error, an empty file, CRLF line endings, a byte order mark, non-ASCII titles, and a 1,000-line file that the post-edit hook reviews in under 2 seconds.
   - No toolchains: the tests must pass on a machine with no Python, JDK, .NET, Go, Ruby or PHP.
   - Evals: realistic files in `evals/corpus/<language>/<framework>/` with labels in `evals/labels.json`, meeting the thresholds in [evals/README.md](../evals/README.md).
8. **Docs.** Run `npm run build && node scripts/gen-support-matrix.mjs` to update the support matrix in [rules.md](rules.md#which-rules-run-on-which-language), add the language to [languages.md](languages.md), and add a section for the adapter to this page.
9. **Check.** `npm run build && npm test && npm run lint && npm run coverage && npm run eval` must all pass.
