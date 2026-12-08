# Rules

Each rule has an id that never changes. A finding names the rule, the place, the evidence and a fix. Run `qa-core-review rules` for the list and `qa-core-review explain <ruleId>` for one rule with its examples.

This page covers every rule that is built. Each case is shown in TypeScript first, and the same rules run on JavaScript files. A Python and a Java example follow where the case exists in those languages.

| Id | Name | Default | Scope | What it finds | Also in qa-core-verify |
| --- | --- | --- | --- | --- | --- |
| [QCR-A001](#qcr-a001) | no-assertion | error | universal | A test with no assertion. | QCV-W001 |
| [QCR-A002](#qcr-a002) | trivial-assertion | error | universal | An assertion whose result is fixed by the code itself. | QCV-W004 |
| [QCR-A003](#qcr-a003) | cannot-fail-assertion | error | universal, with cases for some frameworks | An assertion that looks real and cannot fail. | QCV-W002, QCV-W003 |
| [QCR-A004](#qcr-a004) | conditional-assertion | warn | universal | Every assertion sits inside a condition, a loop or a callback. | QCV-W007 |
| [QCR-W001](#qcr-w001) | hard-wait | warn | universal | A fixed sleep in a test or a hook. | QCV-W010 |
| [QCR-S001](#qcr-s001) | brittle-selector | warn | UI frameworks | A selector that depends on page layout or on generated names. | QCV-L004 |
| [QCR-E001](#qcr-e001) | swallowed-error | error | universal | An assertion failure that is caught and ignored. | QCV-W008 |
| [QCR-F001](#qcr-f001) | focused-test | error | runners with focus | A focused test or suite: `.only`, `fit`, `fdescribe`. | QCV-W009 |
| [QCR-F002](#qcr-f002) | skipped-test | warn | universal | A test or suite that is skipped with no condition, a to-do, or a fixme. | QCV-W009 |
| [QCR-D001](#qcr-d001) | duplicate-test | warn | universal | A test with the same body as another test, or the same title in one file. | none |
| [QCR-N001](#qcr-n001) | missing-negative-case | info | universal | A group of tests with happy paths only. | none |
| [QCR-M001](#qcr-m001) | over-mocking | error / warn / info | universal, with subject detection per framework | The code under test is replaced by a mock. | none |
| [QCR-P001](#qcr-p001) | snapshot-only | warn / info | universal | A test whose only assertions are snapshots. | none |
| [QCR-C001](#qcr-c001) | missing-cleanup | warn | universal | State that a test creates and never restores. | none |
| [QCR-X001](#qcr-x001) | parse-error | info | universal | A file that cannot be parsed, or a test file with no test in it. | none |
| [QCR-X002](#qcr-x002) | suppression-without-reason | info | universal | A suppression comment that does not say why. | none |
| [QCR-X003](#qcr-x003) | no-static-adapter | info | generic adapter | A test file in a language with no static rules yet. | none |
| [QCR-G001](#qcr-g001) | unmatched-step | warn | Gherkin | A Gherkin step that no step definition of the project matches. | none |
| [QCR-K001](#qcr-k001) | perf-no-thresholds | warn | k6, JMeter | A load script with no thresholds and no check on response times. | none |
| [QCR-L000](#qcr-l000) | llm-unavailable | info | LLM mode | The LLM review of a file did not run or gave no usable reply. | none |
| [QCR-L001](#qcr-l001) | llm-finding | warn | LLM mode | A problem that the LLM review found in a test. | none |
| [QCR-L002](#qcr-l002) | llm-missing-case | info | LLM mode | A case that the LLM review says is not tested. | none |

The last column names the check in qa-core-verify that looks for the same problem in a Playwright suite. The column was checked against [the rules of qa-core-verify](https://github.com/sprintsynergyio/qa-core-verify/blob/main/docs/rules.md) on 2026-11-30. Two differences in scope: QCV-W010 reports a hard wait only when no assertion follows it, and QCV-L004 reads `locator()` strings only.

## Which rules run on which language

A rule runs on a file when the adapter of its language fills in everything the rule needs. This table is made from the code by `scripts/gen-support-matrix.mjs`.

<!-- support-matrix:start -->
| Rule | Needs from the adapter | JavaScript, TypeScript | Python | Java | Robot Framework | Go | Ruby | C# | PHP | Kotlin | Gherkin | Postman | k6, JMeter |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| [QCR-A001](#qcr-a001) | tests, assertions | yes | yes | yes | yes | yes | yes | yes | yes | yes | yes | yes | yes |
| [QCR-A002](#qcr-a002) | assertions, assertion-operands | yes | yes | yes | yes | yes | yes | yes | yes | yes | no | yes | yes |
| [QCR-A003](#qcr-a003) | assertions, assertion-operands, reachability | yes | yes | yes | yes | yes | yes | yes | yes | yes | no | yes | yes |
| [QCR-A004](#qcr-a004) | assertions | yes | yes | yes | yes | yes | yes | yes | yes | yes | no | yes | yes |
| [QCR-W001](#qcr-w001) | waits | yes | yes | yes | yes | yes | yes | yes | yes | yes | no | yes | yes |
| [QCR-S001](#qcr-s001) | selectors | yes | yes | yes | yes | no | yes | yes | yes | yes | no | no | yes |
| [QCR-E001](#qcr-e001) | try-blocks | yes | yes | yes | yes | no | yes | yes | yes | yes | no | yes | no |
| [QCR-F001](#qcr-f001) | modifiers | yes | yes | yes | yes | yes | yes | yes | yes | yes | yes | yes | yes |
| [QCR-F002](#qcr-f002) | modifiers | yes | yes | yes | yes | yes | yes | yes | yes | yes | yes | yes | yes |
| [QCR-D001](#qcr-d001) | body-hash | yes | yes | yes | yes | yes | yes | yes | yes | yes | yes | yes | yes |
| [QCR-N001](#qcr-n001) | tests, assertions | yes | yes | yes | yes | yes | yes | yes | yes | yes | yes | yes | yes |
| [QCR-M001](#qcr-m001) | mocks, assertions, assertion-operands | yes | yes | yes | no | yes | yes | yes | yes | yes | no | no | no |
| [QCR-P001](#qcr-p001) | assertions | yes | yes | yes | yes | yes | yes | yes | yes | yes | no | yes | yes |
| [QCR-C001](#qcr-c001) | resources, hooks | yes | yes | yes | yes | yes | yes | yes | yes | yes | no | no | no |
| [QCR-X001](#qcr-x001) | none | yes | yes | yes | yes | yes | yes | yes | yes | yes | yes | yes | yes |
| [QCR-X002](#qcr-x002) | none | yes | yes | yes | yes | yes | yes | yes | yes | yes | yes | yes | yes |
| [QCR-X003](#qcr-x003) | none | yes | yes | yes | yes | yes | yes | yes | yes | yes | no | yes | yes |
| [QCR-G001](#qcr-g001) | linked-steps | no | no | no | no | no | no | no | no | no | yes | no | no |
| [QCR-K001](#qcr-k001) | assertions | n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a | yes |
<!-- support-matrix:end -->

The three LLM rules (`QCR-L000` to `QCR-L002`) are not in this table: they need nothing from an adapter. They can show up for every file that is sent in LLM mode, also for a file in a language with no static rules.

When a file cannot be parsed, the tool reads it line by line. It then knows the tests, their modifiers, their assertions and their sleeps, so only the rules that need nothing more still run, and their findings have low confidence. Ruby has no line-by-line reader yet: a Ruby file that cannot be parsed gets `QCR-X001` only.

## Settings every rule has

In the config, a rule is `"off"`, a severity (`"error"`, `"warn"`, `"info"`), or an object:

```json
{
  "rules": {
    "QCR-A004": "off",
    "QCR-A002": "warn",
    "QCR-A001": { "severity": "warn", "languages": ["typescript"] }
  }
}
```

A severity in the config sets the level of the rule. A case that a rule reports at a level of its own keeps it: the picks by position of `QCR-S001`, the implicit wait of `QCR-W001`, the expected failure of `QCR-F002`, the visual checks of `QCR-P001` and the test data of `QCR-C001` stay info, the two warn cases of `QCR-M001` stay warn and its check of calls only stays info. Set the rule to `"info"` to bring everything down to info. `languages` limits the rule to those languages.

## Suppressing a finding

When a rule is right in general and wrong in one place, switch it off there and say why. There are three ways.

**For the next line**, with a comment in the syntax of the language:

```ts
// qa-core-review-disable-next-line QCR-W001 -- the animation has no event to wait for
await page.waitForTimeout(500);
```

```python
# qa-core-review-disable-next-line QCR-W001 -- the report job has no event to wait for
time.sleep(2)
```

The comment covers the findings that start on the line after it. Name one rule or several, with commas between them. A finding about a whole test, such as `QCR-A001`, starts on the line of the test, so the comment goes above the test.

**For a whole file**, with a comment before the first statement of the file:

```ts
// qa-core-review-disable QCR-S001 -- the legacy grid has no test ids, tracked in SHOP-142
import { expect, test } from '@playwright/test';
```

In a Java file the comment goes above the `package` line.

**In the config**, which also works for files that have no comments:

```json
{
  "suppressions": [
    { "file": "legacy/**", "rules": ["QCR-W001", "QCR-S001"], "reason": "The legacy suite is replaced in Q1." },
    { "file": "tests/smoke.spec.ts", "rules": ["QCR-A001"], "test": "Smoke > opens the shop", "reason": "It only has to load." }
  ]
}
```

`file` is a glob. `test` is optional and is the full title of one test: the titles of its suites and its own title, joined by " > ".

A Postman collection is JSON, which has no comments, so the config is the only way there. The test title is the request name with the folders above it, for example `"test": "Orders > Create order"`. A comment inside a script of the collection is part of the script, not a suppression, and is not read as one.

A reason is required: the text after ` -- ` in a comment, or `reason` in the config. A comment with no reason does nothing, and [QCR-X002](#qcr-x002) reports it. A config entry with no reason is a config error.

A suppressed finding is not printed and counts for nothing: not for the verdict of a test, not for the totals, not for the exit code. It stays in `report.json` with `"suppressed": true`, and the summary line says how many there are.

<a id="qcr-a001"></a>
## QCR-A001 `no-assertion` (error)

A test that runs code and checks nothing. It passes whatever the code does.

Bad:

```ts
test('user can log in', async ({ page }) => {
  await page.goto('https://www.saucedemo.com');
  await page.getByRole('button', { name: 'Login' }).click();
});
```

Good:

```ts
test('user can log in', async ({ page }) => {
  await page.goto('https://www.saucedemo.com');
  await page.getByRole('button', { name: 'Login' }).click();
  await expect(page).toHaveURL(/inventory\.html/);
});
```

Fix: Add an assertion that checks the value the code returns or the state it changes, for example a return value, a field, a response body or a visible element.

In Python:

```python
# Bad
def test_user_can_log_in(driver):
    driver.get("https://www.saucedemo.com")
    driver.find_element(By.ID, "login-button").click()

# Good
def test_user_can_log_in(driver):
    driver.get("https://www.saucedemo.com")
    driver.find_element(By.ID, "login-button").click()
    assert driver.find_element(By.CLASS_NAME, "title").text == "Products"
```

In Java:

```java
// Bad
@Test
void userCanLogIn() {
    driver.get("https://www.saucedemo.com");
    driver.findElement(By.id("login-button")).click();
}

// Good
@Test
void userCanLogIn() {
    driver.get("https://www.saucedemo.com");
    driver.findElement(By.id("login-button")).click();
    assertEquals("Products", driver.findElement(By.className("title")).getText());
}
```

What counts as an assertion:

- `expect(...)`, `assert(...)` and `assert.method(...)`, Chai `should`, Cypress `.should(...)` and `.and(...)`, `sinon.assert`.
- A supertest check inside the request chain: `request(app).get('/orders').expect(200)`.
- A call to a helper that contains an assertion: a function in the same file, a page object method or a function the test file imports, a custom Cypress command. Helpers are counted one level deep: a helper that only calls another helper does not count.
- A test that expects an error: `expect(fn).toThrow()`, `.rejects`, `assert.throws`.
- A check written by hand: `if (response.status() !== 200) throw new Error(...)`, `expect.fail()`, `assert.fail()`.
- A Cypress chain that ends with `.contains('text')`, when it is the last command of the test.

Not reported: a test that is skipped, `todo` or `fixme` (also through its `describe`), and a test with an empty body.

If the tool cannot see into one of your helpers, for example one that comes from a package, name it in the config:

```json
{ "assertionHelpers": ["verifyCart", "expectLoggedIn"] }
```

In Python, a check is an `assert` statement, a `self.assert*` method, `pytest.raises` and its relatives, a Playwright `expect(...)`, a mock assertion such as `assert_called_once()`, a pytest-check, PyHamcrest or assertpy check, a snapshot comparison, or a call to a helper that holds one of these (in the file, in a module it imports, or in `conftest.py`). A wait such as `WebDriverWait(...).until(...)` is not counted as a check.

In Java, a check is a JUnit or TestNG `assert*` method, `assertThrows`, `fail(...)`, an AssertJ, Hamcrest, Truth or Playwright `assertThat(...)`, a Mockito `verify(...)`, a REST Assured check after `then()`, a Spring `andExpect(...)`, a Reactor `StepVerifier`, an Approvals snapshot, a Selenide `should...` call, a method whose name starts with `assert`, or a call to a helper that holds one of these (in the file, in a class it extends, or in a project class it imports). A test with `@Test(expected = ...)` or `expectedExceptions` expects an error, and that is its check. A wait such as `new WebDriverWait(...).until(...)` is not counted as a check. The finding is on the first line of the test, which is its first annotation.

Turn it off: `"rules": { "QCR-A001": "off" }` in the config, or `--disable QCR-A001` on the command line.

<a id="qcr-a002"></a>
## QCR-A002 `trivial-assertion` (error)

An assertion whose result is fixed by the code itself: a literal checked against a literal, or the same expression on both sides.

Bad:

```ts
expect(true).toBe(true);
expect(cart.total()).toBe(cart.total());
```

Good:

```ts
expect(cart.items).toContainEqual(item);
expect(cart.total()).toBe(29.99);
```

Fix: Check a value that the code under test produced, against the value you expect.

In Python:

```python
# Bad
assert True
assert cart.total() == cart.total()

# Good
assert item in cart.items
assert cart.total() == 29.99
```

In Java:

```java
// Bad
assertTrue(true);
assertEquals(cart.total(), cart.total());

// Good
assertTrue(cart.items().contains(item));
assertEquals(29.99, cart.total(), 0.001);
```

Also reported: `assert(true)`, `assert.ok(1)`, `expect(null).toBeNull()`, and the same assertions inside a hook.

Not reported:

- A real check written backwards, with the expected value first: `expect(2).toBe(items.length)`.
- A negated self comparison such as `expect(nextId()).not.toBe(nextId())`. It can fail, so it is a real check.

In Python, `assert True`, `assert 1 == 1`, `self.assertTrue(True)` and `self.assertEqual(x, x)` are reported. A comparison handed to `assertTrue` or `assertFalse` is read as that comparison, so `self.assertTrue(total == total)` is reported too. `assert False` and `assert False, "message"` are not: they are the plain way to fail a test, the same as `pytest.fail(...)`, and are read as a fail call.

In Java, `assertTrue(true)`, `assertEquals(1, 1)`, `assertEquals(x, x)` and `assertThat("a").isEqualTo("a")` are reported, in JUnit, in TestNG (where the actual value comes first), and in AssertJ, Hamcrest and Truth.

Turn it off: `"rules": { "QCR-A002": "off" }` in the config, or `--disable QCR-A002` on the command line.

<a id="qcr-a003"></a>
## QCR-A003 `cannot-fail-assertion` (error)

An assertion that looks real and can never go red. Each case below has its own message. An assertion is reported once, for the first case that matches.

### An assertion that is started and never finished

Bad:

```ts
expect(page.getByText('Products'));
expect(total).toBeTruthy;
```

Good:

```ts
await expect(page.getByText('Products')).toBeVisible();
expect(total).toBeTruthy();
```

Fix: Finish the assertion by calling a matcher.

In Python:

```python
# Bad
expect(page.get_by_text("Products"))

# Good
expect(page.get_by_text("Products")).to_be_visible()
```

Fix in Python: Finish the assertion by calling a matcher, for example to_be_visible() or to_have_text(...).

In Java:

```java
// Bad
assertThat(cart.total());

// Good
assertThat(cart.total()).isEqualTo(29.99);
```

Fix in Java: Finish the assertion: call a check on assertThat(...), such as isEqualTo(...) or isVisible(), and end a StepVerifier with verify() or verifyComplete().

### An assertion after a return or a throw

Bad:

```ts
return;
expect(cart.items).toHaveLength(1);
```

Good:

```ts
expect(cart.items).toHaveLength(1);
return;
```

Fix: Move the assertion before the return or throw, or remove the early exit.

In Python:

```python
# Bad
return
assert len(cart.items) == 1

# Good
assert len(cart.items) == 1
return
```

Fix in Python: Move the assertion before the return or raise, or remove the early exit.

In Java:

```java
// Bad
cart.add("apple");
fail("not written yet");
assertEquals(1, cart.items().size());

// Good
cart.add("apple");
assertEquals(1, cart.items().size());
```

Fix in Java: Take out the call that always throws before the assertion, such as a fail(...) left over from a test that was not written yet.

### An async assertion that is not awaited

Bad:

```ts
expect(page.getByRole('button', { name: 'Checkout' })).toBeVisible();
expect(loadCart('c-1')).resolves.toHaveProperty('items');
```

Good:

```ts
await expect(page.getByRole('button', { name: 'Checkout' })).toBeVisible();
await expect(loadCart('c-1')).resolves.toHaveProperty('items');
```

Fix: Put await before the assertion, or return it from the test.

In Python:

```python
# Bad
async def test_checkout_is_shown(page):
    expect(page.get_by_role("button", name="Checkout")).to_be_visible()

# Good
async def test_checkout_is_shown(page):
    await expect(page.get_by_role("button", name="Checkout")).to_be_visible()
```

Fix in Python: Put await before the assertion. In the async API of Playwright every expect(...) check has to be awaited.

### A check that a locator object exists

Bad:

```ts
expect(page.locator('#checkout')).toBeTruthy();
```

Good:

```ts
await expect(page.locator('#checkout')).toBeVisible();
```

Fix: Check what the element shows or does, for example that it is visible or has the right text.

In Python:

```python
# Bad
assert page.locator("#checkout")

# Good
expect(page.locator("#checkout")).to_be_visible()
```

In Java:

```java
// Bad
assertNotNull(driver.findElement(By.id("checkout")));

// Good
assertTrue(driver.findElement(By.id("checkout")).isDisplayed());
```

Fix in Java: Check what the element shows or does, for example isDisplayed() or its text. findElement never gives null (it throws when the element is missing), and a Playwright locator exists before the element does.

### A count compared with zero in a way that is always true

Bad:

```ts
expect(await rows.count()).toBeGreaterThanOrEqual(0);
```

Good:

```ts
await expect(rows).toHaveCount(3);
```

Fix: Compare the count with the number you expect, or check that it is greater than zero.

In Python:

```python
# Bad
assert len(rows) >= 0

# Good
assert len(rows) == 3
```

In Java:

```java
// Bad
assertTrue(rows.size() >= 0);

// Good
assertEquals(3, rows.size());
```

### A list or object literal checked for being truthy

Bad:

```ts
expect([cart.total(), 42]).toBeTruthy();
```

Good:

```ts
expect(cart.total()).toBe(42);
```

Fix: Check the value itself. A list or an object that is written out is always truthy.

In Python:

```python
# Bad
assert (cart.total(), 42)

# Good
assert cart.total() == 42
```

Fix in Python: Check the value itself. A tuple or a list that is written out with items is always true, so assert (value, "message") never fails.

### A check on a mock that does not exist or is never called

Bad:

```ts
expect(mailer.send).toHaveBeenCalled;
```

Good:

```ts
expect(mailer.send).toHaveBeenCalled();
```

Fix: Use a real assertion method of the mock, and call it.

In Python:

```python
# Bad
payment.called_once_with(42)
mailer.send.assert_called_once

# Good
payment.assert_called_once_with(42)
mailer.send.assert_called_once()
```

Fix in Python: Use a real assertion method of the mock, and call it: assert_called_once_with(...), not called_once_with(...). A mock accepts any other name and returns a new mock.

In Java:

```java
// Bad
verify(mailer);

// Good
verify(mailer).send("ana", "receipt");
```

Fix in Java: Name the call you expect after verify(mock): verify(mailer).send(...). verify(mailer) by itself checks nothing.

In JS/TS this is a mock matcher that is named and never called. In Python it is also a method that a mock does not have: a mock accepts any name, so `send.called_once_with(1)` and a misspelled `assert_called_once_wiht(1)` run and check nothing.

### A soft assertion that is never reported

Found in Java files only: a check on a soft assertion object (AssertJ `SoftAssertions`, TestNG `SoftAssert`) that the test makes with `new` and never asks for its failures. A soft assertion collects failures and goes on. They fail the test only when `assertAll()` is called.

Bad:

```java
SoftAssertions softly = new SoftAssertions();
softly.assertThat(cart.owner()).isEqualTo("ana");
softly.assertThat(cart.size()).isEqualTo(2);
```

Good:

```java
SoftAssertions softly = new SoftAssertions();
softly.assertThat(cart.owner()).isEqualTo("ana");
softly.assertThat(cart.size()).isEqualTo(2);
softly.assertAll();
```

Fix: Ask the object that collects the soft assertions for its failures at the end of the test, or let the test framework make and report it.

Fix in Java: Call assertAll() on the soft assertion object at the end of the test, or let the framework report it: SoftAssertions.assertSoftly(...), a try-with-resources with AutoCloseableSoftAssertions, or the SoftAssertionsExtension.

### A truth check that is given a second value

Found in Python files only: `self.assertTrue(a, b)` with a second value that is not a text. unittest takes the second value as the failure message, so only `a` is checked.

Bad:

```python
self.assertTrue(cart.total(), 29.99)
```

Good:

```python
self.assertEqual(cart.total(), 29.99)
```

Fix: Compare the two values with an equality assertion.

Fix in Python: Use assertEqual to compare the two values. assertTrue checks only the first one and takes the second as the failure message.

Details:

- **Not finished** is only reported for a whole statement. `const check = expect(total)` is left alone, because it may be finished later.
- **Not awaited** covers Playwright web-first matchers, `expect.poll`, `.resolves` and `.rejects`, `assert.rejects`, and expect-webdriverio matchers on an element or on `browser`. An assertion that is returned, or passed to `Promise.all` that is awaited, counts as awaited.
- **Locator** needs the tool to know that the value is a locator: a call such as `page.locator(...)`, `page.getByRole(...)`, `cy.get(...)`, `$(...)`, or a variable that holds one in the same test. In a Testing Library file, `getByText` throws when the text is missing, so `expect(screen.getByText('x')).toBeTruthy()` is a real check and is not reported.
- **Present** is a check that a value is there when the adapter knows it always is, such as a k6 response or its status (see [k6 examples](#k6-examples)). Check what the value holds, such as the status code or a field of the body.
- **Count** means "at least 0": `toBeGreaterThanOrEqual(0)` or `not.toBeLessThan(0)` on a `.length`, a `.size` or a `.count()`.

In Python: the tuple form `assert (value, "message")` is reported as the list case, because a tuple with items is always true. **Not awaited** covers `expect(...)` of the async Playwright API. **Count** covers `len(...)` and `.count()`, also inside `self.assertTrue(len(rows) >= 0)`. **Never reached** is an assertion after a `return` or a `raise` in the same block.

In Java: **Not finished** is an `assertThat(...)` of AssertJ, Truth or Playwright with no check after it, and a Reactor `StepVerifier` that is never run with `verify()`. **Mock** is `verify(mailer);` with no method named after it. **Locator** is `assertNotNull(...)` on a Selenium `findElement(...)`, which throws and never gives null, or on a Playwright locator. **Count** covers `.size()`, `.length` and `.count()`. **Never reached** is an assertion after a `fail(...)` call in the same block; the compiler already refuses code after a plain `return` or `throw`.

Turn it off: `"rules": { "QCR-A003": "off" }` in the config, or `--disable QCR-A003` on the command line.

<a id="qcr-a004"></a>
## QCR-A004 `conditional-assertion` (warn)

Every assertion of the test is inside an `if`, a `switch`, a ternary, `&&`, a loop, a `catch` block, or a callback that may never run. When the condition is false or the list is empty, the test passes with zero checks.

Bad:

```ts
const error = page.getByTestId('error');
if (await error.isVisible()) {
  await expect(error).toContainText('locked out');
}
```

Good:

```ts
await expect(page.getByTestId('error')).toContainText('locked out');
```

Fix: Assert without the condition, or first check that there is something to check: for example the length of the list before the loop.

In Python:

```python
# Bad
for item in api.get("/items").json():
    assert item["price"] > 0

# Good
items = api.get("/items").json()
assert len(items) > 0
for item in items:
    assert item["price"] > 0
```

In Java:

```java
// Bad
for (Item item : api.items()) {
    assertTrue(item.price() > 0);
}

// Good
List<Item> items = api.items();
assertFalse(items.isEmpty());
for (Item item : items) {
    assertTrue(item.price() > 0);
}
```

Not reported when:

- At least one assertion always runs, for example a check of the length before the loop.
- The test calls `expect.assertions(n)` or `expect.hasAssertions()`.
- The callback always runs: `test.step`, a promise `then`, `waitFor`, Cypress `should(fn)`, `then` and `within`, the function given to `expect(...)`.
- The callback is what ends the test: it calls `done()`, or the `resolve` of a promise the test returns.
- The condition is the check: `if (!ok) throw new Error(...)` or `if (!ok) expect.fail(...)`.

In Python, a guard is an `if`, a `while`, a `for` over something that can be empty, a `lambda`, or a helper that is handed to another call to be called later (`for_each_item(check_price)`). A `for` over a list that is written out (`for user in ["a", "b"]:`) always runs and is not a guard, and neither is a `with` block such as `with self.subTest(...)`. `if a != b: pytest.fail(...)` is not reported: there the condition is the check.

In Java, a guard is an `if`, a `switch`, a loop over something that can be empty, or a lambda that is handed to another call (`orders.forEach(order -> ...)`). A `for` over a list that is written out (`for (String user : List.of("a", "b"))`) always runs and is not a guard, and neither is a lambda given to `assertAll(...)`, `assertThrows(...)` or `SoftAssertions.assertSoftly(...)`. `if (order != null) { fail(...); }` is not reported: there the condition is the check.

Turn it off: `"rules": { "QCR-A004": "off" }` in the config, or `--disable QCR-A004` on the command line.

<a id="qcr-w001"></a>
## QCR-W001 `hard-wait` (warn)

A fixed sleep in a test or in a hook. It makes every run slower, and the test still fails on the day the page needs longer than the sleep.

Bad:

```ts
await page.getByRole('button', { name: 'Add to cart' }).click();
await page.waitForTimeout(3000);
await expect(page.getByTestId('shopping-cart-badge')).toHaveText('1');
```

Good:

```ts
await page.getByRole('button', { name: 'Add to cart' }).click();
await expect(page.getByTestId('shopping-cart-badge')).toHaveText('1');
```

Fix: Wait for a condition instead: a web-first assertion, an explicit wait (WebDriverWait, waitForResponse) or a polling helper. For timing failures that come and go, see qa-core-flaky.

In Python:

```python
# Bad
driver.find_element(By.ID, "add-to-cart-sauce-labs-backpack").click()
time.sleep(3)
assert driver.find_element(By.CLASS_NAME, "shopping_cart_badge").text == "1"

# Good
driver.find_element(By.ID, "add-to-cart-sauce-labs-backpack").click()
WebDriverWait(driver, 10).until(EC.text_to_be_present_in_element((By.CLASS_NAME, "shopping_cart_badge"), "1"))
```

Fix in Python: Wait for a condition instead: WebDriverWait(driver, 10).until(...) in Selenium, an expect(...) assertion in Playwright, or a polling helper. For timing failures that come and go, see qa-core-flaky.

In Java:

```java
// Bad
driver.findElement(By.id("add-to-cart-sauce-labs-backpack")).click();
Thread.sleep(3000);
assertEquals("1", driver.findElement(By.className("shopping_cart_badge")).getText());

// Good
driver.findElement(By.id("add-to-cart-sauce-labs-backpack")).click();
new WebDriverWait(driver, Duration.ofSeconds(10))
    .until(ExpectedConditions.textToBe(By.className("shopping_cart_badge"), "1"));
```

Fix in Java: Wait for a condition instead: new WebDriverWait(driver, timeout).until(...) in Selenium, an assertThat(locator) check in Playwright, or Awaitility. For timing failures that come and go, see qa-core-flaky.

What counts as a fixed sleep:

- Playwright `page.waitForTimeout(3000)`, Cypress `cy.wait(2000)`, WebdriverIO `browser.pause(3000)`.
- `await sleep(500)`, `await delay(500)`, `await setTimeout(500)` from `node:timers/promises`, and `await new Promise((resolve) => setTimeout(resolve, 500))`.
- A sleep whose amount is a variable, such as `cy.wait(pageLoad)`. The message then has no number.

Not reported:

- A wait for a condition: `cy.wait('@orders')`, `page.waitForResponse(...)`, `page.waitForURL(...)`, `waitForDisplayed`, `browser.waitUntil(...)`, `waitFor(...)`, `expect.poll(...)`.
- A fake clock: `jest.advanceTimersByTime(300)`, `vi.runAllTimers()`, `cy.tick(1000)`, `page.clock.fastForward(...)`.
- A timeout setting: `test.setTimeout(60_000)`, `{ timeout: 10000 }`.
- A sleep at or below `maxMs`.

### A long implicit wait (info)

WebdriverIO only, for now. `browser.setTimeout({ implicit: ... })` above 5000 ms is reported as info. With an implicit wait, every lookup of a missing element takes that long to fail, and it adds up with your explicit waits.

Bad:

```ts
await browser.setTimeout({ implicit: 10000 });
```

Good:

```ts
await $('[data-test="shopping-cart-badge"]').waitForDisplayed({ timeout: 10000 });
```

Fix: Keep the implicit wait at 0 or short, and wait for each condition where the test needs it.

In Python:

```python
# Bad
driver.implicitly_wait(10)

# Good
WebDriverWait(driver, 10).until(EC.visibility_of_element_located((By.CLASS_NAME, "shopping_cart_badge")))
```

In Java:

```java
// Bad
driver.manage().timeouts().implicitlyWait(Duration.ofSeconds(30));

// Good
new WebDriverWait(driver, Duration.ofSeconds(10))
    .until(ExpectedConditions.visibilityOfElementLocated(By.className("shopping_cart_badge")));
```

### Options

```json
{ "rules": { "QCR-W001": { "maxMs": 250 } } }
```

`maxMs` (default 0): a sleep of this many milliseconds or fewer is not reported.

In Python: `time.sleep(...)` and `asyncio.sleep(...)` (seconds, shown as milliseconds), also under another name after `from time import sleep`, and `page.wait_for_timeout(...)`. Selenium `implicitly_wait(...)` over 5 seconds is the info case. `WebDriverWait(...).until(...)`, `page.wait_for_selector(...)` and the other `wait_for_*` calls wait for a condition and are not reported.

In Java: `Thread.sleep(...)`, `TimeUnit.SECONDS.sleep(...)` (shown as milliseconds), Selenide `sleep(...)`, Guava `sleepUninterruptibly(...)` and Playwright `page.waitForTimeout(...)`. Selenium `implicitlyWait(...)` over 5 seconds is the info case. `WebDriverWait`, `FluentWait`, Awaitility and the Playwright `waitFor*` calls wait for a condition and are not reported.

Turn it off: `"rules": { "QCR-W001": "off" }` in the config, or `--disable QCR-W001` on the command line.

<a id="qcr-s001"></a>
## QCR-S001 `brittle-selector` (warn)

A selector that depends on the layout of the page or on generated names. It breaks when the page changes, while the feature still works. This rule runs on UI tests: Playwright, Cypress and WebdriverIO in JS/TS, and Playwright and Selenium in Python. Selectors in hooks such as `beforeEach` are checked too.

Fix: Prefer role, label or test id selectors. For Playwright suites, qa-core-heal can repair many broken locators at once.

### An XPath that depends on layout

The XPath starts at `/html`, has a positional index such as `[3]` or `[last()]`, or has 4 or more steps. A short XPath on an attribute, such as `//button[@data-test="add-to-cart"]`, is fine.

Bad:

```ts
await page.locator('//div[3]/div[2]/button[2]').click();
```

Good:

```ts
await page.getByRole('button', { name: 'Add to cart' }).click();
```

In Python:

```python
# Bad
driver.find_element(By.XPATH, "/html/body/div[1]/div/div[2]/button[3]").click()

# Good
driver.find_element(By.CSS_SELECTOR, "[data-test='add-to-cart-sauce-labs-backpack']").click()
```

In Java:

```java
// Bad
driver.findElement(By.xpath("//div[2]/div[1]/div/form/input[3]")).click();

// Good
driver.findElement(By.id("login-button")).click();
```

### A selector that picks by position

The selector has `:nth-child(`, `:nth-of-type(`, `:nth-last-child(`, `:nth-last-of-type(` or the Playwright `>> nth=`.

Bad:

```ts
cy.get('.inventory_list > div:nth-child(2) button').click();
```

Good:

```ts
cy.get('[data-test="add-to-cart-sauce-labs-backpack"]').click();
```

In Python:

```python
# Bad
page.locator(".inventory_list > div:nth-child(2) button").click()

# Good
page.locator("[data-test='add-to-cart-sauce-labs-backpack']").click()
```

In Java:

```java
// Bad
page.locator("ul.inventory_list > li:nth-child(3) button").click();

// Good
page.getByTestId("add-to-cart-sauce-labs-bolt-t-shirt").click();
```

### A generated class or id

A class or an id that a styling library or a framework writes at build time, so it changes with the next build: `css-1q2w3e4` (Emotion), `sc-bdnylx` (styled-components), `jss42` and `makeStyles-root-12` (Material UI), `_button_1x2y3_12` and `Button_primary__3xK2a` (CSS modules), `ng-tns-c123-4` (Angular), `ember123` (Ember), or a name with a hash in it such as `item-4f3a2b1c`.

Bad:

```ts
await page.locator('.css-1q2w3e4').click();
```

Good:

```ts
await page.getByTestId('checkout').click();
```

In Python:

```python
# Bad
page.locator(".css-1q2w3e4").click()

# Good
page.get_by_test_id("checkout").click()
```

In Java:

```java
// Bad
driver.findElement(By.cssSelector(".css-1x2y3z4")).click();

// Good
driver.findElement(By.cssSelector("[data-test='checkout']")).click();
```

### A selector that follows the page structure

The selector chains 4 or more combinators (`>`, a space, `+`, `~`). One new wrapper `div` breaks it.

Bad:

```ts
await page.locator('#root > div > main > section > button').click();
```

Good:

```ts
await page.getByRole('button', { name: 'Checkout' }).click();
```

In Python:

```python
# Bad
page.locator("#root > div > main > section > button").click()

# Good
page.get_by_role("button", name="Checkout").click()
```

In Java:

```java
// Bad
driver.findElement(By.cssSelector("#root > div > div > main > section > button")).click();

// Good
driver.findElement(By.id("checkout")).click();
```

### A pick by position in a list (info)

`.nth(2)` or `.eq(2)` with an index above 0, and `.first()` or `.last()` on a selector that is not a role, a label or a test id. Often there is no better way, so this is info: it never changes the verdict of a test.

Bad:

```ts
await page.locator('.inventory_item').nth(2).click();
```

Good:

```ts
await page.locator('.inventory_item').filter({ hasText: 'Sauce Labs Backpack' }).click();
```

Fix: Pick the element by something it shows, such as its text, a role with a name or a test id, not by its place in a list.

In Python:

```python
# Bad
page.locator(".inventory_item").nth(2).click()

# Good
page.locator(".inventory_item").filter(has_text="Sauce Labs Backpack").click()
```

In Java:

```java
// Bad
driver.findElements(By.className("inventory_item")).get(2).click();

// Good
driver.findElement(By.cssSelector("[data-test='add-to-cart-sauce-labs-bolt-t-shirt']")).click();
```

### Not reported

- Role, label, text and test id locators: `getByRole`, `getByLabel`, `getByText`, `getByTestId`, `cy.contains`, `$('aria/Username')`.
- Test id attributes: `[data-testid=...]`, `[data-test=...]`, `[data-qa=...]`, `[data-cy=...]`, and the attribute you name in `testIdAttribute`.
- Plain ids and classes written by people: `#login-button`, `.inventory_item_name`, `.card__title`.
- `.first()` or `.last()` of a role, a label or a test id, and index 0.
- A selector built at run time (a variable or a template with a value in it). The tool only reads literal text.

Each selector gives one finding: the first case that fits, in the order above.

### Options

```json
{
  "testIdAttribute": "data-automation",
  "rules": { "QCR-S001": { "allowPatterns": ["^#app-root", "\\.legacy-"] } }
}
```

- `allowPatterns` (default none): regular expressions. A selector whose text matches one of them is not reported.
- `testIdAttribute` (top level, default `data-testid`): your own test id attribute. A selector on it counts as a test id.

In Python the rule reads Playwright (`page.locator`, `get_by_*`, `page.click("...")`) and Selenium (`By.XPATH`, `By.CSS_SELECTOR` and the other `By` strategies, and the old `find_element_by_*` methods). A pick is `.nth(n)`, `.first` or `.last` in Playwright and `find_elements(...)[n]` with `n` above 0 in Selenium.

In Java the rule reads Selenium (`By.xpath`, `By.cssSelector` and the other `By` strategies, and `@FindBy` fields), Playwright (`page.locator`, `getBy*`, `page.click("...")`) and Selenide (`$`, `$$`, `$x`). A pick is `.nth(n)`, `.first()` or `.last()` in Playwright and `findElements(...).get(n)` with `n` above 0 in Selenium.

Turn it off: `"rules": { "QCR-S001": "off" }` in the config, or `--disable QCR-S001` on the command line.

<a id="qcr-e001"></a>
## QCR-E001 `swallowed-error` (error)

An assertion inside a `try` block or a promise chain whose handler catches the failure and goes on. The check fails, the handler logs a line, and the test passes.

### A catch block that hides a failed assertion

Bad:

```ts
try {
  await expect(page.getByTestId('total')).toHaveText('$32.39');
} catch (e) {
  console.log('total did not match', e);
}
```

In Python:

```python
# Bad
try:
    expect(page.get_by_test_id("total")).to_have_text("$32.39")
except Exception as error:
    print("total did not match", error)

# Good
expect(page.get_by_test_id("total")).to_have_text("$32.39")
```

Fix in Python: Take the assertion out of the try block, or raise the error again in the except block. To go on after a failed check, use a soft assertion (pytest-check).

In Java:

```java
// Bad
try {
    assertEquals("$32.39", cart.total());
} catch (Throwable ignored) {
    // nothing
}

// Good
assertEquals("$32.39", cart.total());
```

Fix in Java: Take the assertion out of the try block, or throw the error again in the catch block. To go on after a failed check, use soft assertions (AssertJ SoftAssertions, TestNG SoftAssert).

Good:

```ts
await expect(page.getByTestId('total')).toHaveText('$32.39');
```

Fix: Take the assertion out of the try block, or throw the error again in the handler. To go on after a failed check, use a soft assertion.

Reported when the `try` part has an assertion (also one level down, in a helper) and the `catch` block does none of these: throw, call `expect.fail(...)`, `assert.fail(...)` or `done(error)`, or make an assertion of its own.

### A .catch() handler that hides a failed assertion

Bad:

```ts
await expect(page.getByTestId('promo-banner')).toBeVisible().catch(() => {});
```

Good:

```ts
await expect(page.getByTestId('promo-banner')).toBeVisible();
```

Fix: Remove the .catch() from the assertion, so that a failed check fails the test. To go on after a failed check, use a soft assertion.

Reported when the chain before `.catch(...)` has an assertion and the handler does nothing or only logs: `() => {}`, `() => undefined`, `() => null`, `console.log`, `console.error`, `console.warn`, `noop`, or a function whose body does not throw. `.catch(() => done())` is reported too: `done()` with no argument ends a Mocha test as passed.

### Not reported

- `try` with `finally` and no `catch`.
- A handler that throws again, also with a new error: `catch (e) { throw new Error('cart', { cause: e }); }`.
- A handler that fails the test or checks the error: `.catch(done)`, `catch (e) { expect(e.status).toBe(400); }`.
- A `try` block with no assertion inside, such as a click on a cookie banner that may not be there.
- Soft assertions (`expect.soft`). They do not throw, so a handler cannot hide them, and the runner still fails the test at the end.
- A handler that turns the failure into a value the test goes on with: `.then(() => true).catch(() => false)`.
- A handler given by a name the tool cannot see into: `.catch(reportFailure)`.

In Python the handler is an `except` block. `except Exception`, `except BaseException`, `except AssertionError`, a bare `except` and `contextlib.suppress(...)` of one of these catch a failed assertion. `except ValueError` and other specific errors do not, so they are not reported. Not reported either: a handler that has `raise`, calls `pytest.fail(...)` or `self.fail(...)`, or asserts, and `try` with `finally` only.

In Java the handler is a `catch` block. `catch (Throwable ...)`, `catch (Error ...)`, `catch (AssertionError ...)` and a multi-catch that names one of these catch a failed assertion. `catch (Exception ...)` does not, because a failed assertion is an `Error` in Java, so it is not reported. Not reported either: a handler that throws, calls `fail(...)` or asserts, and `try` with `finally` only.

Turn it off: `"rules": { "QCR-E001": "off" }` in the config, or `--disable QCR-E001` on the command line.

<a id="qcr-f001"></a>
## QCR-F001 `focused-test` (error)

A test or a suite that is marked to run alone. When it is committed by mistake, the runner skips every other test and the run is still green.

Bad:

```ts
test.only('adds item to cart', async ({ page }) => {
  // ...
});
```

Good:

```ts
test('adds item to cart', async ({ page }) => {
  // ...
});
```

Fix: Remove the focus before you commit. To stop it from coming back, let CI refuse focused tests (Playwright forbidOnly, Mocha --forbid-only).

What counts: `test.only`, `it.only`, `describe.only`, `context.only`, `specify.only`, `test.describe.only`, `fit`, `fdescribe`, `it.only.each(...)`, and `{ only: true }` in the options of a `node:test` test. A focused suite gives one finding, on the suite.

Not reported: the word `only` in a title or as a method of your own code (`filters.only('in-stock')`), and tags that select tests from the command line.

Python: pytest and unittest have no way to focus one test in the code, so this rule finds nothing in a Python file.

Turn it off: `"rules": { "QCR-F001": "off" }` in the config, or `--disable QCR-F001` on the command line.

<a id="qcr-f002"></a>
## QCR-F002 `skipped-test` (warn)

A test or a suite that is switched off with no condition. Nobody is told, and the check it made is gone until someone remembers it.

Bad:

```ts
it.skip('rejects an empty password', () => {
  // ...
});
```

Good:

```ts
test('uploads a file', async ({ page }) => {
  test.skip(process.platform === 'win32', 'File picker is not supported on Windows CI');
  // ...
});
```

Fix: Turn the test back on, or delete it. If it has to wait, skip it on a condition and say why, with the ticket that tracks it.

In Python:

```python
# Bad
@pytest.mark.skip
def test_rejects_empty_password(page):
    ...

# Good
@pytest.mark.skipif(sys.platform == "win32", reason="File picker is not supported on Windows CI")
def test_uploads_a_file(page):
    ...
```

Fix in Python: Turn the test back on, or delete it. If it has to wait, use skipif with a condition and a reason that names the ticket.

In Java:

```java
// Bad
@Disabled
@Test
void appliesACoupon() {
    assertEquals(9.0, cart.apply("SAVE10"), 0.001);
}

// Good
@Test
void appliesACoupon() {
    assertEquals(9.0, cart.apply("SAVE10"), 0.001);
}
```

Fix in Java: Turn the test back on, or delete it. If it has to wait, say why in the annotation, with the ticket that tracks it: @Disabled("SHOP-123: the coupon service is down").

What counts:

- `test.skip('title', ...)`, `it.skip`, `xit`, `xtest`, `test.fixme('title', ...)`, `test.skip.each(...)`, and `{ skip: true }` in the options of a `node:test` test.
- A bare `test.skip()`, `test.fixme()` or `this.skip()` at the top of a test body.
- A to-do: `it.todo('title')`, `{ todo: true }`, and a Mocha test with a title and no function.
- A skipped suite: `describe.skip`, `xdescribe`, `context.skip`, `test.describe.skip`, `test.describe.fixme`. It gives one finding, on the suite.

The message has the reason when the test gives one: "This test is skipped: The orders API is down until SHOP-142 is fixed."

A skipped test with no assertion is reported once, by this rule, and not by `QCR-A001`.

Not reported:

- A skip on a condition: `test.skip(browserName === 'webkit', 'reason')`, `test.fixme(isMobile, 'reason')`, `if (!process.env.API_URL) this.skip();`, `it.skipIf(...)`, `it.runIf(...)`.
- A condition for a whole file or group: `test.skip(process.platform === 'win32', 'reason')` and `test.skip(({ browserName }) => browserName !== 'chromium', 'reason')`.
- `test.slow()`.

### An expected failure (info)

`test.fail(...)`, `it.failing(...)` and `it.fails(...)` say that a test is known to fail. That is a fair way to keep a known bug visible, so it is info: "Expected failure: make sure this is tracked."

Bad:

```ts
test.fail('rounds the tax up', async ({ page }) => {
  // ...
});
```

Good:

```ts
// Fails until SHOP-142 is fixed: the tax is rounded down.
test.fail('rounds the tax up', async ({ page }) => {
  // ...
});
```

Fix: Say which bug makes the test fail and where it is tracked, and remove the mark when the bug is fixed.

In Python:

```python
# Bad
@pytest.mark.xfail
def test_rounds_the_tax_up(cart):
    ...

# Good
@pytest.mark.xfail(reason="SHOP-142: the tax is rounded down", strict=True)
def test_rounds_the_tax_up(cart):
    ...
```

Fix in Python: Say which bug makes the test fail and where it is tracked, in reason=. With strict=True the test fails as soon as the bug is fixed, so the mark does not stay forever.

In Python: `@pytest.mark.skip` and `@unittest.skip(...)` on a test or on a class, and `pytest.skip(...)` or `self.skipTest(...)` as a plain statement of a test body. Not reported: `@pytest.mark.skipif(...)`, `@unittest.skipIf(...)`, `@unittest.skipUnless(...)`, and a skip inside an `if`. `@pytest.mark.xfail` and `@unittest.expectedFailure` are the info case.

In Java: `@Disabled` (JUnit 5), `@Ignore` (JUnit 4 and TestNG) and `@Test(enabled = false)` (TestNG), on a test or on a class. A reason written in the annotation is shown in the message. Not reported: the conditional annotations (`@DisabledOnOs`, `@EnabledIfSystemProperty` and their relatives) and an assumption such as `Assumptions.assumeTrue(...)`.

Turn it off: `"rules": { "QCR-F002": "off" }` in the config, or `--disable QCR-F002` on the command line.

<a id="qcr-d001"></a>
## QCR-D001 `duplicate-test` (warn)

A copied test. It adds run time and a second place to fix, and it often means a case was planned and never written.

### A test with the same body as another test

Two tests have the same body when their code is the same after comments and spaces are taken out. Every copy after the first is reported, in the same file or in another file of the same language. The message and the evidence name the first copy.

Bad:

```ts
test('login works', async ({ page }) => {
  await login(page, 'standard_user');
  await expect(page).toHaveURL(/inventory/);
});

test('login works for standard user', async ({ page }) => {
  await login(page, 'standard_user');
  await expect(page).toHaveURL(/inventory/);
});
```

Good:

```ts
for (const user of ['standard_user', 'performance_glitch_user']) {
  test(`login works for ${user}`, async ({ page }) => {
    await login(page, user);
    await expect(page).toHaveURL(/inventory/);
  });
}
```

Fix: Delete the copy, or change it so that it checks another case. For the same steps with other data, write one parameterized test.

In Python:

```python
# Bad
def test_login_works(page):
    login(page, "standard_user")
    expect(page).to_have_url(re.compile("inventory"))


def test_login_works_for_standard_user(page):
    login(page, "standard_user")
    expect(page).to_have_url(re.compile("inventory"))

# Good
@pytest.mark.parametrize("user", ["standard_user", "performance_glitch_user"])
def test_login_works(page, user):
    login(page, user)
    expect(page).to_have_url(re.compile("inventory"))
```

Fix in Python: Delete the copy, or change it so that it checks another case. For the same steps with other data, use @pytest.mark.parametrize or subTest.

In Java:

```java
// Bad
@Test
void addsAnApple() {
    cart.add("apple");
    assertEquals(1, cart.size());
}

@Test
void addsAPear() {
    cart.add("apple");
    assertEquals(1, cart.size());
}

// Good
@ParameterizedTest
@ValueSource(strings = {"apple", "pear"})
void addsAnItem(String name) {
    cart.add(name);
    assertEquals(1, cart.size());
}
```

Fix in Java: Delete the copy, or change it so that it checks another case. For the same steps with other data, write one @ParameterizedTest, or one test with a TestNG @DataProvider.

### Two tests with the same title in one file

Two tests in one file with the same full title (suite titles and test title). Their bodies may differ.

Bad:

```ts
it('adds an item', () => {
  expect(new Cart().add('backpack').items).toHaveLength(1);
});

it('adds an item', () => {
  expect(new Cart().add('backpack').add('onesie').total).toBe(37.98);
});
```

Good:

```ts
it('adds an item', () => {
  expect(new Cart().add('backpack').items).toHaveLength(1);
});

it('adds the prices of two items', () => {
  expect(new Cart().add('backpack').add('onesie').total).toBe(37.98);
});
```

Fix: Give each test a title that says what it checks, so that a failure report points to one test.

In Python:

```python
# Bad
def test_adds_an_item():
    assert len(Cart().add("backpack").items) == 1


def test_adds_an_item():
    assert Cart().add("backpack").add("onesie").total == 37.98

# Good
def test_adds_an_item():
    assert len(Cart().add("backpack").items) == 1


def test_adds_the_prices_of_two_items():
    assert Cart().add("backpack").add("onesie").total == 37.98
```

Fix in Python: Give each test a name that says what it checks. Python keeps only the last function with a name, so the first of the two never runs.

In Java:

```java
// Bad
@Test
@DisplayName("adds an item")
void addsAnApple() { ... }

@Test
@DisplayName("adds an item")
void addsAPear() { ... }

// Good
@Test
@DisplayName("adds an apple")
void addsAnApple() { ... }

@Test
@DisplayName("adds a pear")
void addsAPear() { ... }
```

### Not reported

- A parameterized test: `it.each(...)`, `test.each(...)`, and tests made in a `for` loop or a `forEach`. It is one test with many cases.
- The same steps with other data. A different user name or price makes a different body.
- A body with fewer than 2 statements. It is too small to call a copy.
- The same title in two different suites, or in two files.
- A copy in another language. A `.js` file is not compared with a `.ts` file.

In Python, two functions with the same name in one module or class are the same title, and there the first one never runs: Python keeps the last definition. A test with `@pytest.mark.parametrize` is not compared.

In Java, two tests have the same title when they have the same `@DisplayName` in one class. A `@ParameterizedTest` and a TestNG test with a `dataProvider` are not compared.

Turn it off: `"rules": { "QCR-D001": "off" }` in the config, or `--disable QCR-D001` on the command line.

<a id="qcr-n001"></a>
## QCR-N001 `missing-negative-case` (info)

A group of tests where every test is a happy path. Tests written in one go, by a person or by an AI tool, often cover only what should work. This rule is a hint with low confidence: it reads titles and assertions, it does not know your feature.

Bad:

```ts
describe('applyDiscount', () => {
  it('applies 10% off', () => {
    expect(applyDiscount(100, 'SAVE10')).toBe(90);
  });
  it('applies 20% off', () => {
    expect(applyDiscount(100, 'SAVE20')).toBe(80);
  });
});
```

Good:

```ts
describe('applyDiscount', () => {
  it('applies 10% off', () => {
    expect(applyDiscount(100, 'SAVE10')).toBe(90);
  });
  it('rejects an unknown code', () => {
    expect(() => applyDiscount(100, 'NOPE')).toThrow('Invalid code');
  });
});
```

Fix: Add at least one test for what must not work: bad input, a missing value, or a failure of something the code depends on.

In Python:

```python
# Bad
class TestApplyDiscount:
    def test_ten_percent(self):
        assert apply_discount(100, "SAVE10") == 90

    def test_twenty_percent(self):
        assert apply_discount(100, "SAVE20") == 80

# Good
class TestApplyDiscount:
    def test_ten_percent(self):
        assert apply_discount(100, "SAVE10") == 90

    def test_rejects_unknown_code(self):
        with pytest.raises(ValueError, match="Invalid code"):
            apply_discount(100, "NOPE")
```

In Java:

```java
// Bad
@Test
void addsAnItem() { ... }

@Test
void totalsTheCart() { ... }

// Good
@Test
void addsAnItem() { ... }

@Test
void rejectsANegativeQuantity() {
    assertThrows(IllegalArgumentException.class, () -> cart.add("apple", -1));
}
```

A group is the tests of one `describe` block (the innermost one), or the tests of a file that are in no block. The rule reports once per group, on the line of the block, when the group has 2 or more tests and none of them looks like an error case. A test looks like an error case when:

- a word in its title or in the titles of its blocks starts with one of: invalid, error, fail, reject, wrong, empty, missing, denied, unauthorized, forbidden, expired, locked, limit, max, min, zero, negative, boundary, overflow, timeout, edge, null, undefined, none, nil, 404, 401, 403, 500, or the title has "not found". `rejectsUnknownCode` and `rejects_unknown_code` are read as words;
- it expects an exception: `toThrow`, `rejects`, `assert.throws`;
- it checks a status code of 400 or more;
- one of its assertions has the text "error", "invalid" or "required" in it.

The message suggests two or three cases from the title of the group: a group named "checkout" gets "checkout with an empty cart", "checkout with a missing postal code" and "checkout with a payment that is declined". A title the rule does not know gets "empty input", "invalid input" and "a server error".

This rule never changes the verdict of a test or the exit code at the default `--fail-on error`.

In Python a group is a test class, or the tests of a file that are outside every class. A test counts as a negative case when it uses `pytest.raises`, `assertRaises` or a relative, checks a status of 400 or above, or says so in its name (`test_rejects_...`, `test_wrong_password`, `test_empty_cart`).

In Java a group is a test class. A test counts as a negative case when it uses `assertThrows`, `assertThatThrownBy` or a relative, has `@Test(expected = ...)` or `expectedExceptions`, checks a status of 400 or above, or says so in its name (`rejectsANegativeQuantity`, `wrongPassword`, `emptyCart`).

Turn it off: `"rules": { "QCR-N001": "off" }` in the config, or `--disable QCR-N001` on the command line.

<a id="qcr-m001"></a>
## QCR-M001 `over-mocking` (error)

The code under test is replaced by a mock, so the test checks the mock. Such a test stays green when the real code is broken or deleted. The first two cases are errors. Two are warnings, because the test may still check something real. One is a hint (info): a test whose only check is a call on a mock.

### The code under test is mocked

Error. The module under test is the one the test file is named after: `cart.test.ts` tests the import `./cart` or `../src/cart`. Reported when that module is mocked with `vi.mock`, `jest.mock` or `jest.doMock`.

Bad:

```ts
import { getTotal } from './cart';

vi.mock('./cart', () => ({ getTotal: vi.fn(() => 42) }));

it('returns the total', () => {
  expect(getTotal([{ price: 40 }, { price: 2 }])).toBe(42);
});
```

Good:

```ts
import { getTotal } from './cart';

vi.mock('./tax', () => ({ taxRate: () => 0 }));

it('returns the total', () => {
  expect(getTotal([{ price: 40 }, { price: 2 }])).toBe(42);
});
```

Fix: Mock what the code under test depends on, not the code under test itself.

In Python:

```python
# Bad
from shop.cart import Cart


@patch("shop.cart.Cart")
def test_returns_total(cart_class):
    cart_class.return_value.total.return_value = 42
    assert Cart().total() == 42

# Good
from shop.cart import Cart


@patch("shop.cart.tax_rate", return_value=0)
def test_returns_total(tax_rate):
    assert Cart([{"price": 40}, {"price": 2}]).total() == 42
```

In Java:

```java
// Bad
@Mock Prices prices;

@Test
void readsThePrice() {
    when(prices.of("apple")).thenReturn(99);
    assertEquals(99, prices.of("apple"));
}

// Good
@Mock PriceTable table;
@InjectMocks Prices prices;

@Test
void readsThePrice() {
    when(table.lookup("apple")).thenReturn(99);
    assertEquals(99, prices.of("apple"));
}
```

Fix in Java: Mock what the class under test depends on, not the class itself. Make the real object with new, or with @InjectMocks.

### A stubbed function is called and checked

Error. A mock function is given a fixed reply (`mockReturnValue`, `mockResolvedValue`, `vi.fn(() => 42)`, sinon `returns` or `resolves`), and the test then calls that same function inside an assertion. Like the first case, it is reported only in a file whose module under test is known. This covers `vi.fn()`, `jest.fn()` and `sinon.stub()` stored under a name, `vi.spyOn`, `jest.spyOn` and `sinon.stub` on a method, and a reply set on a mocked import or on a member: `vi.mocked(pay).mockResolvedValue(...)`, `(pay as jest.Mock).mockReturnValue(...)`, `gateway.charge.mockResolvedValue(...)`.

The rule follows the reply through one local variable: after `const receipt = await gateway.charge(20)`, a check of `receipt` or of `receipt.reference` is a check of the mock. The variable must be assigned once, from a call. A value that goes through the code under test first (`const receipt = await checkout.pay(20)`, where `pay` calls the stubbed `gateway.charge`) is a real result and is not reported.

Bad:

```ts
it('loads the user', async () => {
  const getUser = vi.fn().mockResolvedValue({ id: 7, name: 'Sam' });
  expect(await getUser(7)).toEqual({ id: 7, name: 'Sam' });
});
```

Good:

```ts
it('loads the user', async () => {
  const http = { get: vi.fn().mockResolvedValue({ id: 7, name: 'Sam' }) };
  expect(await new UserService(http).getUser(7)).toEqual({ id: 7, name: 'Sam' });
});
```

Fix: Call the real function and check what it returns. Give fixed replies only to the things it depends on.

In Python:

```python
# Bad
from shop.cart import get_total


@patch("shop.cart.get_total", return_value=42)
def test_returns_total(mock_total):
    assert get_total([{"price": 40}, {"price": 2}]) == 42

# Good
from shop.cart import get_total


@patch("shop.cart.tax_rate", return_value=0)
def test_returns_total(tax_rate):
    assert get_total([{"price": 40}, {"price": 2}]) == 42
```

In Java:

```java
// Bad
when(gateway.fee("4111")).thenReturn(30);
assertEquals(30, gateway.fee("4111"));

// Good
when(gateway.fee("4111")).thenReturn(30);
assertEquals(1030, checkout.total(cart, "4111"));
```

Fix in Java: Call the real method and check what it returns. Give fixed replies only to the things it depends on.

### A test that checks only calls on mocks (info)

Info, a hint. Every assertion of the test checks a call on a mock (`toHaveBeenCalled`, `toHaveBeenCalledWith`, `sinon.assert.calledOnce`), in a test or file where a mock stands in for real code. It is a hint and not a warning because such a test is often a fair one: when the job of the code is to make one call, a check of that exact call (`toHaveBeenCalledWith(order)`), or a check that it was never made, tests the code. On the eval corpus this case was right for a vague check (`toHaveBeenCalled()`, `assert_called_once()`, `verify(repository).save(any())`) and wrong for an exact one, about half of the time each.

Bad:

```ts
it('places the order', async () => {
  await placeOrder(cart);
  expect(mailer.send).toHaveBeenCalledTimes(1);
});
```

Good:

```ts
it('places the order', async () => {
  const order = await placeOrder(cart);
  expect(order.status).toBe('placed');
  expect(mailer.send).toHaveBeenCalledTimes(1);
});
```

Fix: Also check a result: what the code returns, what it saves, or what the user sees.

In Python:

```python
# Bad
def test_places_the_order(mailer):
    place_order(cart, mailer)
    mailer.send.assert_called_once()

# Good
def test_places_the_order(mailer):
    order = place_order(cart, mailer)
    assert order.status == "placed"
    mailer.send.assert_called_once()
```

In Java:

```java
// Bad
checkout.pay(cart, "4111");
verify(mailer).send("ana", "receipt");

// Good
Receipt receipt = checkout.pay(cart, "4111");
assertEquals("paid", receipt.status());
verify(mailer).send("ana", "receipt");
```

### Every import of the file is mocked (warn)

Warn, once per file. Every module the file imports is mocked. Type imports and the test framework do not count. A module is mocked when a mock replaces the module itself, or every name the file imports from it: `patch("shop.users.UserRepository")` in a file with `from shop.users import UserService` leaves `UserService` real, so `shop.users` is not mocked. When the module under test is among them, only that case is reported.

Bad:

```ts
import { placeOrder } from '../src/orders';
import { charge } from '../src/payments';

jest.mock('../src/orders');
jest.mock('../src/payments');
```

Good:

```ts
import { placeOrder } from '../src/orders';
import { charge } from '../src/payments';

jest.mock('../src/payments');
```

Fix: Keep the module under test real. Mock only what is slow, random or outside your control.

In Python:

```python
# Bad
from shop.orders import OrderService
from shop.payments import PaymentClient


@patch("shop.orders.OrderService")
@patch("shop.payments.PaymentClient")
def test_places_the_order(payment_client, order_service):
    ...

# Good
from shop.orders import OrderService
from shop.payments import PaymentClient


@patch("shop.payments.PaymentClient")
def test_places_the_order(payment_client):
    ...
```

### Every network request is faked (warn)

Warn. A `page.route` or `cy.intercept` on `**/*`, `**`, `*` or `/.*/` answers every request with a fixed reply, and the test then checks the page.

Bad:

```ts
await page.route('**/*', (route) => route.fulfill({ json: { items: [] } }));
await page.goto('https://www.saucedemo.com/cart.html');
await expect(page.getByTestId('cart-list')).toBeVisible();
```

Good:

```ts
await page.route('**/api/cart', (route) => route.fulfill({ json: { items: [] } }));
await page.goto('https://www.saucedemo.com/cart.html');
await expect(page.getByTestId('cart-list')).toBeVisible();
```

Fix: Fake only the requests this test is about, and let the others go to the real server or to a test server.

In Python:

```python
# Bad
page.route("**/*", lambda route: route.fulfill(json={"items": []}))
page.goto("https://www.saucedemo.com/cart.html")
expect(page.get_by_test_id("cart-list")).to_be_visible()

# Good
page.route("**/api/cart", lambda route: route.fulfill(json={"items": []}))
page.goto("https://www.saucedemo.com/cart.html")
expect(page.get_by_test_id("cart-list")).to_be_visible()
```

In Java:

```java
// Bad
page.route("**/*", route -> route.fulfill(new Route.FulfillOptions().setBody("{}")));
assertThat(page.locator(".inventory_item")).hasCount(0);

// Good
page.route("**/api/recommendations", route -> route.fulfill(new Route.FulfillOptions().setBody("[]")));
assertThat(page.locator(".inventory_item")).hasCount(6);
```

### Not reported

- A module mock that keeps the real module: `vi.importActual`, `jest.requireActual`, or `importOriginal` in the factory.
- A mock of something the code under test depends on.
- A test that watches the real code through a plain callback or a spy that calls through: `const onSave = vi.fn(); save(form, onSave); expect(onSave).toHaveBeenCalledWith(form)`.
- A fake for one endpoint, and a route handler that lets requests go on (`route.continue()`).
- The first two cases in a file whose module under test is not known. They need a file name that matches an import, or an entry in `subjectMap`.

### Options

```json
{ "rules": { "QCR-M001": { "subjectMap": { "tests/checkout/**": "../../src/checkout" } } } }
```

`subjectMap` (default none): for test files whose name does not match the module they test. The key is a glob for test files, and the value is the module as the test files import it.

In Python the rule reads `patch`, `patch.object`, `mocker.patch`, `mocker.spy`, `monkeypatch.setattr`, named `Mock` objects, Playwright `page.route`, and `responses`, `respx` and `requests_mock`. The module under test is the import with the name of the test file (`test_cart.py` and `shop.cart`), or the one that `subjectMap` gives. When no module has that name, the imported class that has it is the code under test (`test_user_service.py` and `from shop.users import UserService`): a patch of `shop.users.UserService` or of one of its methods replaces it, and a patch of another name of that module (`shop.users.UserRepository`) does not. Two imported classes with that name give no code under test. A patch replaces the code under test when the file imports the patched name from that module or calls it there; when the tool cannot tell, it says nothing. A reply set on a mock that comes from a fixture of another file (`gateway.charge.return_value = {...}`) is read as a fixed reply of `gateway.charge`. A patch with no `return_value` still answers in place of the real code, so it counts as a fixed reply; `wraps=` and `mocker.spy` keep the real behavior and do not. One limit: after `from shop.cart import get_total`, `patch("shop.cart.get_total")` does not replace the name the test already holds, so such a test calls the real function. It is reported all the same, because the test sets out to stub what it tests.

In Java the rule reads Mockito (`@Mock`, `@Spy`, `@MockBean`, `mock(...)`, `spy(...)`, `mockStatic(...)`, `when(...).thenReturn(...)`, `doReturn(...).when(...)` and the BDD forms), WireMock `stubFor(...)` and Playwright `page.route(...)`. The class under test is the one that `subjectMap` gives, the `@InjectMocks` field, or the class the test file is named after (`PricesTest` and `Prices`). A spy keeps the real behavior until one of its methods is given a reply. The case "every import of the file is mocked" is not reported for Java, because a Java mock names a class and not an import.

Turn it off: `"rules": { "QCR-M001": "off" }` in the config, or `--disable QCR-M001` on the command line.

<a id="qcr-p001"></a>
## QCR-P001 `snapshot-only` (warn)

A test whose only assertions are snapshots. A snapshot passes on the first run whatever the output is, and when it fails it is often recorded again without a look.

### A test with only snapshot assertions

Snapshot matchers: `toMatchSnapshot`, `toMatchInlineSnapshot`, `toMatchFileSnapshot`, `toThrowErrorMatchingSnapshot`, `toThrowErrorMatchingInlineSnapshot` and the Playwright `toMatchAriaSnapshot`. One finding per test, on its first snapshot.

Bad:

```ts
it('renders the cart', () => {
  const html = renderCart([{ name: 'Backpack', price: 29.99 }]);
  expect(html).toMatchSnapshot();
});
```

Good:

```ts
it('renders the cart', () => {
  const html = renderCart([{ name: 'Backpack', price: 29.99 }]);
  expect(html).toContain('Backpack');
  expect(html).toContain('$29.99');
  expect(html).toMatchSnapshot();
});
```

Fix: Add assertions on the values that matter, so that the test says what must be true. Keep the snapshot next to them if it helps.

In Python:

```python
# Bad
def test_renders_cart(snapshot):
    html = render_cart([{"name": "Backpack", "price": 29.99}])
    assert html == snapshot

# Good
def test_renders_cart(snapshot):
    html = render_cart([{"name": "Backpack", "price": 29.99}])
    assert "Backpack" in html
    assert "$29.99" in html
    assert html == snapshot
```

In Java:

```java
// Bad
@Test
void printsTheReceipt() {
    Approvals.verify(cart.receipt());
}

// Good
@Test
void printsTheReceipt() {
    assertEquals(29.99, cart.total(), 0.001);
    Approvals.verify(cart.receipt());
}
```

### An inline snapshot recorded empty

Reported for each empty inline snapshot, also when the test has other assertions.

Bad:

```ts
it('formats the receipt', () => {
  const receipt = formatReceipt({ items: ['backpack'], tax: 2.4 });
  expect(receipt.total).toBe('$32.39');
  expect(receipt.lines).toMatchInlineSnapshot();
});
```

Good:

```ts
it('formats the receipt', () => {
  const receipt = formatReceipt({ items: ['backpack'], tax: 2.4 });
  expect(receipt.total).toBe('$32.39');
  expect(receipt.lines).toMatchInlineSnapshot(`"Backpack $29.99, Tax $2.40"`);
});
```

Fix: Run the test once, read what the runner writes into the snapshot, and commit it only when it is right.

### A test with only visual checks (info)

Visual matchers: `toHaveScreenshot`, `toMatchImageSnapshot` and `matchImageSnapshot`. Visual testing is a valid choice, so this is info and never changes the verdict of a test. A test with a visual check and a snapshot is reported as snapshot-only (warn).

Bad:

```ts
test('shows the cart', async ({ page }) => {
  await page.goto('https://www.saucedemo.com/cart.html');
  await expect(page).toHaveScreenshot('cart.png');
});
```

Good:

```ts
test('shows the cart', async ({ page }) => {
  await page.goto('https://www.saucedemo.com/cart.html');
  await expect(page.getByTestId('cart-list')).toBeVisible();
  await expect(page).toHaveScreenshot('cart.png');
});
```

Fix: Look at each new baseline image before you commit it. One assertion on what the page must show makes a failure easier to read.

Not reported: a test with at least one assertion that is not a snapshot or a visual check.

In Python: syrupy (`assert value == snapshot`), pytest-snapshot (`snapshot.assert_match(...)`) and snapshottest (`self.assertMatchSnapshot(...)`).

In Java: ApprovalTests (`Approvals.verify(...)` and its relatives, `JsonApprovals.verifyAsJson(...)`) and `toMatchSnapshot(...)` of java-snapshot-testing.

Turn it off: `"rules": { "QCR-P001": "off" }` in the config, or `--disable QCR-P001` on the command line.

<a id="qcr-c001"></a>
## QCR-C001 `missing-cleanup` (warn)

State that a test or a hook takes hold of and never gives back. It leaks into the tests that run after it, and they pass or fail by the order of the run.

A thing counts as given back when the release is in the same test, or in an `afterEach` or `afterAll` hook of the same suite or of a suite around it. A hook in another suite does not count. An after hook at the top of the file covers every test in the file.

### Fake timers that are never switched back

`vi.useFakeTimers()`, `jest.useFakeTimers()` and `sinon.useFakeTimers()`, given back by `useRealTimers()` or `sinon.restore()`.

Bad:

```ts
it('uses the fixed date', () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-01-01'));
  expect(formatToday()).toBe('Jan 1, 2026');
});
```

Good:

```ts
afterEach(() => {
  vi.useRealTimers();
});

it('uses the fixed date', () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-01-01'));
  expect(formatToday()).toBe('Jan 1, 2026');
});
```

Fix: Switch back to real timers in an afterEach hook. A hook also runs when the test fails; a line at the end of the test does not.

### A spy or stub that is never restored

`vi.spyOn`, `jest.spyOn`, `sinon.spy`, `sinon.stub` and `mock.method`, given back by `mockRestore()`, `restore()`, `restoreAllMocks()` or `sinon.restore()`.

Bad:

```ts
it('logs the order', () => {
  const log = jest.spyOn(console, 'log').mockImplementation(() => {});
  placeOrder({ id: 7 });
  expect(log).toHaveBeenCalledWith('order 7 placed');
});
```

Good:

```ts
afterEach(() => {
  jest.restoreAllMocks();
});

it('logs the order', () => {
  const log = jest.spyOn(console, 'log').mockImplementation(() => {});
  placeOrder({ id: 7 });
  expect(log).toHaveBeenCalledWith('order 7 placed');
});
```

Fix: Restore every spy in an afterEach hook. If the runner config already does it (restoreMocks), set restoreMocksConfigured for this rule.

In Python:

```python
# Bad
class OrderTests(unittest.TestCase):
    def setUp(self):
        self.charge = patch("shop.payments.charge").start()

# Good
class OrderTests(unittest.TestCase):
    def setUp(self):
        patcher = patch("shop.payments.charge")
        self.charge = patcher.start()
        self.addCleanup(patcher.stop)
```

Fix in Python: Stop every patcher that you start: call self.addCleanup(patcher.stop) right after start(). A patch used as a decorator or in a with block, and the mocker fixture, undo themselves.

In Java:

```java
// Bad
MockedStatic<Clock> clock = mockStatic(Clock.class);
clock.when(Clock::now).thenReturn(NOON);

// Good
try (MockedStatic<Clock> clock = mockStatic(Clock.class)) {
    clock.when(Clock::now).thenReturn(NOON);
    assertEquals("12:00", receipt.time());
}
```

Fix in Java: Open the static mock in a try-with-resources, so that it is closed when the test fails too, or close it in an @AfterEach method.

### An environment variable that is never set back

An assignment to `process.env.NAME`, or `vi.stubEnv(...)`. Given back by a second assignment or a `delete` in an after hook, or by `vi.unstubAllEnvs()`.

Bad:

```ts
it('uses the staging API', () => {
  process.env.API_URL = 'https://api.example.test';
  expect(apiUrl()).toBe('https://api.example.test');
});
```

Good:

```ts
const original = process.env.API_URL;

afterEach(() => {
  process.env.API_URL = original;
});

it('uses the staging API', () => {
  process.env.API_URL = 'https://api.example.test';
  expect(apiUrl()).toBe('https://api.example.test');
});
```

Fix: Set the variable back in an afterEach hook, or use the stub helper of the runner and undo it there.

In Python:

```python
# Bad
def test_uses_the_staging_api():
    os.environ["API_URL"] = "https://api.example.test"
    assert api_url() == "https://api.example.test"

# Good
def test_uses_the_staging_api(monkeypatch):
    monkeypatch.setenv("API_URL", "https://api.example.test")
    assert api_url() == "https://api.example.test"
```

Fix in Python: Use monkeypatch.setenv, which pytest puts back after the test, or patch.dict(os.environ, {...}) in a with block.

In Java:

```java
// Bad
@Test
void usesEuros() {
    System.setProperty("shop.currency", "EUR");
    assertEquals("EUR", Prices.currency());
}

// Good
@AfterEach
void clearTheCurrency() {
    System.clearProperty("shop.currency");
}

@Test
void usesEuros() {
    System.setProperty("shop.currency", "EUR");
    assertEquals("EUR", Prices.currency());
}
```

Fix in Java: Clear the property, or set it back to its old value, in an @AfterEach method. A method that runs after the test also runs when the test fails.

### A global that is never put back

An assignment to a member of `globalThis`, `global`, `window` or `Date`, or `vi.stubGlobal(...)`. Given back by a second assignment or a `delete` in an after hook, or by `vi.unstubAllGlobals()`.

Bad:

```ts
it('loads the rates', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => new Response('{"EUR":0.92}')));
  expect(await loadRates()).toEqual({ EUR: 0.92 });
});
```

Good:

```ts
afterEach(() => {
  vi.unstubAllGlobals();
});

it('loads the rates', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => new Response('{"EUR":0.92}')));
  expect(await loadRates()).toEqual({ EUR: 0.92 });
});
```

Fix: Put the global back in an afterEach hook, or use the stub helper of the runner and undo it there.

### A browser, context, page or client that is never closed

`chromium.launch()`, `browser.newContext()`, `browser.newPage()` and `request.newContext()`, given back by `close()` or `dispose()`. A page of a context you open is closed with that context.

Bad:

```ts
test('opens the shop', async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.goto('https://www.saucedemo.com');
  await expect(page).toHaveTitle('Swag Labs');
});
```

Good:

```ts
test('opens the shop', async ({ page }) => {
  await page.goto('https://www.saucedemo.com');
  await expect(page).toHaveTitle('Swag Labs');
});
```

Fix: Close it in an after hook, or let the test runner make it for you: a fixture is closed by the runner.

In Python:

```python
# Bad
def test_checkout():
    driver = webdriver.Chrome()
    driver.get("https://www.saucedemo.com")
    assert "Swag Labs" in driver.title

# Good
@pytest.fixture
def driver():
    driver = webdriver.Chrome()
    yield driver
    driver.quit()


def test_checkout(driver):
    driver.get("https://www.saucedemo.com")
    assert "Swag Labs" in driver.title
```

Fix in Python: Close it after the yield of a fixture, in tearDown, or with a with block, so that it is closed when the test fails too.

In Java:

```java
// Bad
@Test
void showsTheLoginPage() {
    WebDriver driver = new ChromeDriver();
    driver.get("https://www.saucedemo.com");
    assertEquals("Swag Labs", driver.getTitle());
}

// Good
private WebDriver driver;

@BeforeEach
void start() {
    driver = new ChromeDriver();
}

@AfterEach
void stop() {
    driver.quit();
}
```

Fix in Java: Quit or close it in an @AfterEach or @AfterMethod method, or open it in a try-with-resources, so that it is closed when the test fails too.

### Test data that is never deleted (info)

A test that makes a `POST` request (`request.post`, `axios.post`, `cy.request('POST', ...)`) and makes no `DELETE` request. This is info with low confidence: a `POST` is not always a create, and the tool cannot see what an after hook deletes. When the file has an after hook, nothing is reported.

Bad:

```ts
test('creates an order', async ({ request }) => {
  const response = await request.post('https://api.example.test/orders', { data: { item: 'backpack' } });
  expect(response.status()).toBe(201);
});
```

Good:

```ts
test('creates an order', async ({ request }) => {
  const response = await request.post('https://api.example.test/orders', { data: { item: 'backpack' } });
  expect(response.status()).toBe(201);
  const { id } = await response.json();
  await request.delete(`https://api.example.test/orders/${id}`);
});
```

Fix: Delete what the test creates, in the test or in an after hook, so that the next run starts from the same data.

In Python:

```python
# Bad
def test_creates_an_order(api):
    response = api.post("https://api.example.test/orders", json={"item": "backpack"})
    assert response.status_code == 201

# Good
def test_creates_an_order(api):
    response = api.post("https://api.example.test/orders", json={"item": "backpack"})
    assert response.status_code == 201
    api.delete(f"https://api.example.test/orders/{response.json()['id']}")
```

Fix in Python: Delete what the test creates, in the test or after the yield of a fixture, so that the next run starts from the same data.

In Java:

```java
// Bad
given().body(order).post("/orders").then().statusCode(201);

// Good
String id = given().body(order).post("/orders").then().statusCode(201).extract().path("id");
given().delete("/orders/" + id).then().statusCode(204);
```

### Not reported

- Playwright fixtures (`page`, `context`, `browser`, `request`) and a second tab of the fixture context. The runner closes them.
- Cypress `cy.clock()`, `cy.stub()` and `cy.spy()`. Cypress restores them after each test.
- `vi.mock(...)` and `jest.mock(...)`. A module mock belongs to the file.
- `jest.fn()` and `vi.fn()` on their own. They replace nothing.

### Options

```json
{ "rules": { "QCR-C001": { "restoreMocksConfigured": true } } }
```

`restoreMocksConfigured` (default false): set it to true when the runner config has `restoreMocks: true` (Jest or Vitest). Spies with no restore are then not reported. The tool does not read the runner config itself.

In Python: a Selenium driver, a Playwright browser, context or page that the test starts itself, a file from `open(...)`, a database connection, a patcher started with `.start()`, and a write to `os.environ`. Released means: closed in the test (also in `finally`), in `tearDown` or a `teardown_*` function, after the `yield` of the fixture that made it, by `self.addCleanup(...)` or `request.addfinalizer(...)`, or by a `with` block. Fixtures that clean up after themselves are never reported: `page`, `context`, `browser`, `tmp_path`, `monkeypatch`, `mocker`. Everything made inside `with sync_playwright() as p:` is closed by that block. One limit: a delete in a fixture of `conftest.py` is in another file, so a test that relies on it can get the info finding about test data.

In Java: a Selenium driver, or a Playwright `Playwright`, browser, context or page, that the test or a setup method starts and nothing quits or closes; `System.setProperty(...)` with no `System.clearProperty(...)` and no second `setProperty(...)` for the same key after the test; and `mockStatic(...)` or `mockConstruction(...)` outside a try-with-resources that is never closed. A release counts in a `finally` block of the test, in an `@AfterEach`, `@AfterAll`, `@After`, `@AfterMethod` or `@AfterClass` method of the class or of a class it extends, and through a try-with-resources. Closing the `Playwright` object closes what was made from it. A page that the framework hands to the test (`@UsePlaywright`) is closed by the framework. Test data is a REST Assured `post(...)` with no `delete(...)` in the test or in a method that runs around it.

Turn it off: `"rules": { "QCR-C001": "off" }` in the config, or `--disable QCR-C001` on the command line.

<a id="qcr-x001"></a>
## QCR-X001 `parse-error` (info)

Reported once per file, in two cases:

- The file could not be parsed, so it was not reviewed. A file with a few syntax errors is still reviewed. This is for a file that is too broken, such as one with merge conflict markers all over it.
- The file is named like a test file (`cart.test.ts`, `login.cy.js`) and no test was found in it.

It never changes the exit code unless you run with `--fail-on info`.

Turn it off: `"rules": { "QCR-X001": "off" }` in the config, or `--disable QCR-X001` on the command line.

<a id="qcr-x002"></a>
## QCR-X002 `suppression-without-reason` (info)

A suppression comment that does not say why. It is ignored, so the finding it was written for is still reported.

Bad:

```ts
// qa-core-review-disable-next-line QCR-W001
await page.waitForTimeout(500);
```

Good:

```ts
// qa-core-review-disable-next-line QCR-W001 -- the animation has no event to wait for
await page.waitForTimeout(500);
```

Fix: Say why the rule does not apply here, after two dashes. A suppression with a reason is one that a reviewer can agree or disagree with.

In Python:

```python
# Bad
# qa-core-review-disable-next-line QCR-W001
time.sleep(0.5)

# Good
# qa-core-review-disable-next-line QCR-W001 -- the animation has no event to wait for
time.sleep(0.5)
```

In Java:

```java
// Bad
// qa-core-review-disable-next-line QCR-W001
Thread.sleep(500);

// Good
// qa-core-review-disable-next-line QCR-W001 -- the animation has no event to wait for
Thread.sleep(500);
```

See [Suppressing a finding](#suppressing-a-finding) for the three ways to suppress.

In Python the comment starts with `#`: `# qa-core-review-disable-next-line QCR-W001 -- the reason`.

In Java the comment is a `//` or a `/* */` comment. The whole-file form goes above the `package` line.

Turn it off: `"rules": { "QCR-X002": "off" }` in the config, or `--disable QCR-X002` on the command line.

<a id="qcr-x003"></a>
## QCR-X003 `no-static-adapter` (info)

A test file in a language that has no static adapter yet (Scala, Rust, Swift and others, see [Languages](languages.md)). The file is found and listed, and no static rule reads it. Reported once per file:

```
QCR-X003  info   1:1  No static rules for Scala yet. Run with --llm to review this file.
```

The text output prints it once per language and says how many more files of that language there are. The JSON, SARIF and JUnit reports have it for every file.

Fix: Run the review with --llm, or give line patterns for this language under "generic" in the config (see docs/languages.md).

With [line patterns](languages.md#line-patterns-a-few-static-checks-for-a-tier-3-language) in the config, QCR-A001, QCR-W001, QCR-F001 and QCR-F002 run on these files at low confidence, and QCR-X003 is no longer reported for them.

It never changes the exit code unless you run with `--fail-on info`.

Turn it off: `"rules": { "QCR-X003": "off" }` in the config, or `--disable QCR-X003` on the command line.

<a id="qcr-g001"></a>
## QCR-G001 `unmatched-step` (warn)

A step in a `.feature` file that no step definition of the project matches. Cucumber reports the step as undefined and stops the scenario there, so what the scenario says it checks is never run. Often it is a typo, a word changed in one place only, or a value that does not fit the parameter type, such as `many` for `{int}`.

Bad:

```gherkin
Then I should see the inventory
```

Good:

```gherkin
Then the inventory page is shown
```

Fix: Write a step definition for this step, or change the step text to match one that exists. Look for a typo, a changed word, or a parameter type that does not fit, such as {int} for a value in quotes.

How a step is matched: the text after the keyword is matched against every step definition of the project the feature file belongs to (see [Gherkin and Cucumber](adapters.md#gherkin-and-cucumber)), the way the runner of the step definitions matches it. Cucumber expressions and regular expressions in Cucumber.js, playwright-bdd, Cucumber-JVM and Cucumber-Ruby match a step of any keyword. behave, pytest-bdd, Reqnroll and SpecFlow match only the keyword of the definition (`@given` and `[Given]` match `Given` and the `And` and `But` steps after it; `@step` and `[StepDefinition]` match any). A step of a Scenario Outline is matched once per row of its Examples, and is reported when any row matches nothing.

Reported once per step: a Background step is reported on its own line, once for the file.

Not reported:

- Steps of a scenario that is switched off (`@skip`, `@ignore`, `@wip`, `@fixme`, or a skipped feature or rule).
- Any step in a project where no step definition was found at all, as in a repository of feature files whose steps live elsewhere. The rule is then listed as skipped for the file, and so is `QCR-A001`, since nothing is known about what the steps check.
- Any step in a project with a pattern the tool cannot read, or one held in a constant, since that pattern might match it.

A scenario with a step reported here is not also reported by `QCR-A001`: the missing step may be the one that checks.

Turn it off: `"rules": { "QCR-G001": "off" }` in the config, or `--disable QCR-G001` on the command line.

<a id="qcr-k001"></a>
## QCR-K001 `perf-no-thresholds` (warn)

A load script with no thresholds and no check on a response time. k6 ends a run green whatever its checks say, unless a threshold fails, so such a script measures the load and decides nothing: the run passes however slow or broken the system is. Reported once per script, at its first scenario.

Bad:

```js
export const options = { vus: 50, duration: '10m' };
```

Good:

```js
export const options = {
  vus: 50,
  duration: '10m',
  thresholds: {
    http_req_failed: ['rate<0.01'],
    http_req_duration: ['p(95)<500'],
  },
};
```

Fix: Add thresholds to the options, for the error rate and the response time the system must meet, so that a slow or failing run ends red.

Not reported: a script with any threshold in `options.thresholds` (also one whose value is a variable, such as `thresholds: shared`), or with a check on a response timing such as `(r) => r.timings.duration < 400`. When the options come from another module (`export { options } from './config.js'`, or a spread of an imported object), the tool cannot see the thresholds, so this rule and the assertion rules do not run on the file and the report says why. If your thresholds come from a `--config` file, suppress the rule for those scripts in the config with the reason.

In a JMeter test plan the same holds: a plan with no enabled Duration Assertion, no JSR223 or BeanShell assertion that fails on the elapsed time (`prev.getTime()`, `getLatency()`, `getConnectTime()`), and no AutoStop listener with an error rate or a response time is reported, at its first thread group. A Response Assertion on the status code marks failed samples, and JMeter still ends the run green: add a Duration Assertion or an AutoStop rule. If the limits are set outside the plan (the error rate of the JMeter Maven plugin, a CI step that reads the results), suppress the rule for those plans in the config with the reason.

Turn it off: `"rules": { "QCR-K001": "off" }` in the config, or `--disable QCR-K001` on the command line.

<a id="qcr-l000"></a>
## QCR-L000 `llm-unavailable` (info)

Only in LLM mode (`--llm anthropic`, `--llm openai`, and for the size limit also `--llm claude-code`). The LLM review of one file did not run, or its reply could not be used. The static findings of the file are complete without it, and the exit code is the same as with no LLM.

```
QCR-L000  info   1:1  The LLM review of this file did not run: no reply from api.anthropic.com within 60000 ms.
```

The reasons:

| Reason in the message | What happened |
| --- | --- |
| the file has N characters and llm.maxCharsPerFile is M | The file is over the size limit, so it was not sent. |
| HOST answered with HTTP N | The provider refused or failed. After 401, 403 or 404 the files still waiting are not sent, since they would fail the same way. |
| no reply from HOST within N ms | `llm.timeoutMs` ran out. |
| the request to HOST failed | No connection. The files still waiting are not sent. |
| the reply of HOST had no text | The provider answered, with nothing to read. |
| the reply was not valid JSON for the schema, also after one retry | The model was asked once more and still did not give JSON that fits `schemas/llm-output.schema.json`. |

Fix: The static findings do not depend on it. Run the review again, or see docs/llm.md for what each reason means.

Turn it off: `"rules": { "QCR-L000": "off" }` in the config, or `--disable QCR-L000` on the command line.

<a id="qcr-l001"></a>
## QCR-L001 `llm-finding` (warn)

Only with `--llm anthropic` or `--llm openai`. A problem that the model found in a test and can point to with a line number. The rule name carries the category the model chose: `llm-finding/no-assertion`, `weak-assertion`, `cannot-fail`, `wrong-target`, `over-mocking`, `flaky-timing`, `brittle-selector`, `swallowed-error`, `missing-cleanup`, `skipped-or-focused` or `other`.

```
QCR-L001  warn   17:3  The test calls a mock it made itself and never calls the login code, so it cannot fail.
    Evidence: login({ user: 'ana', secret: "<redacted>", mail: '<redacted>' });
    Fix: Call the real login function and assert on the session it returns.
```

- The message and the fix are the words of the model. The evidence is the line of the file as it was sent, after redaction.
- The finding belongs to the test that holds the line, and counts for its verdict.
- The confidence is always `medium`, and `source` is `llm` in the JSON report.
- The model says error, warn or info. An error is lowered to warn unless `llm.allowErrors` is true, so the exit code of a run does not depend on a model by default.
- A finding on a line that is not in the file is dropped. At most 10 per file.
- In `--diff` mode only the findings in changed tests are kept.

The model is told not to repeat the static findings. Where it disagrees with one, that is written to `llm.disagreements` in `report.json`. A disagreement never removes a finding.

Turn it off: `"rules": { "QCR-L001": "off" }` in the config, or `--disable QCR-L001` on the command line.

<a id="qcr-l002"></a>
## QCR-L002 `llm-missing-case` (info)

Only with `--llm anthropic` or `--llm openai`. A case that the model says is not tested, with the exact input and the result to expect. It is the specific form of what [QCR-N001](#qcr-n001) can only hint at.

```
QCR-L002  info   1:1  A case is not tested: POST /login with a wrong password
    Fix: Add a test for it. Expected result: status 401 and no session in the body
```

The finding is on the line of the suite the model named, when the file has a suite with that title, and on line 1 otherwise. It is about the file, not about one test, so it changes no verdict. At most 10 per file.

Turn it off: `"rules": { "QCR-L002": "off" }` in the config, or `--disable QCR-L002` on the command line.

## Ruby examples

The same rules, in Ruby with RSpec, rspec-mocks and Capybara. A check is an expectation finished with a matcher (`expect(x).to eq(1)`, `expect { ... }.to raise_error(...)`, `is_expected.to be_valid`, `x.should == 1`), a Capybara matcher or `assert_` method, a message expectation (`expect(mailer).to receive(:deliver)`, `have_received`), a `raise` under a condition, or a call to a method that holds one of these, in the file or in any file of the project such as `spec/support`. A failed RSpec expectation is not a `StandardError`, so only `rescue Exception` or a rescue of the failure class hides it; a failed Capybara `assert_` method is, so a bare `rescue` hides it too. `fit`, `fdescribe`, `fscenario` and `focus: true` focus; `xit`, `xdescribe`, `xscenario`, `skip: 'why'`, an example with no block and `skip` in the body skip; `pending` runs the example and expects it to fail.

Each case below shows the code to avoid first, then the better form.

A test with no assertion (`QCR-A001`). Add an assertion that checks the value the code returns or the state it changes, for example a return value, a field, a response body or a visible element.

```ruby
# Bad
it 'logs in' do
  visit '/'
  click_button 'Login'
end

# Better
it 'logs in' do
  visit '/'
  click_button 'Login'
  expect(page).to have_current_path('/inventory.html')
end
```

An assertion whose result is fixed by the code itself (`QCR-A002`). Check a value that the code under test produced, against the value you expect.

```ruby
# Bad
expect(true).to be(true)
expect(cart.total).to eq(cart.total)

# Better
expect(cart.items).to include(backpack)
expect(cart.total).to eq(29.99)
```

An assertion that is started and never finished (`QCR-A003/incomplete`). Finish the expectation with .to and a matcher. expect(x) alone, and x.should with no matcher, check nothing.

```ruby
# Bad
expect(cart.items)

# Better
expect(cart.items).to contain_exactly(backpack)
```

An assertion after a return or a throw (`QCR-A003/unreachable`). Take out the return, next or raise before the expectation, or move the expectation above it.

```ruby
# Bad
next
expect(cart.items).to be_empty

# Better
expect(cart.items).to be_empty
```

A check that a locator object exists (`QCR-A003/locator`). Check what the element shows, with a Capybara matcher. find raises when the element is missing, so what it returns is never nil or false.

```ruby
# Bad
expect(find('#checkout')).to be_truthy

# Better
expect(page).to have_button('Checkout')
```

A count compared with zero in a way that is always true (`QCR-A003/count`). Compare the count with the number you expect, or check that it is greater than zero.

```ruby
# Bad
expect(cart.items.size).to be >= 0

# Better
expect(cart.items.size).to eq(3)
```

Every assertion is inside a condition, a loop or a callback (`QCR-A004`). Check outside the if or the loop, or first check that there is something to loop over. Capybara matchers wait for the page, so an if around them is rarely needed.

```ruby
# Bad
all('.inventory_item_price').each do |price|
  expect(price.text).to start_with('$')
end

# Better
expect(page).to have_css('.inventory_item_price', count: 6)
all('.inventory_item_price').each do |price|
  expect(price.text).to start_with('$')
end
```

A fixed sleep (`QCR-W001`). Wait for a condition instead: a Capybara matcher such as have_css or have_content waits by itself, and Selenium::WebDriver::Wait#until waits for any condition.

```ruby
# Bad
click_button 'Add to cart'
sleep 3
expect(page).to have_css('.shopping_cart_badge', text: '1')

# Better
click_button 'Add to cart'
expect(page).to have_css('.shopping_cart_badge', text: '1')
```

A long implicit wait (info) (`QCR-W001/implicit`). Keep the implicit wait at 0 or short, and wait for each condition where the test needs it.

```ruby
# Bad
driver.manage.timeouts.implicit_wait = 10

# Better
Selenium::WebDriver::Wait.new(timeout: 10).until { driver.find_element(css: ".shopping_cart_badge").displayed? }
```

An XPath that depends on layout (`QCR-S001/xpath`). Prefer role, label or test id selectors. For Playwright suites, qa-core-heal can repair many broken locators at once.

```ruby
# Bad
find(:xpath, '/html/body/div/div[2]/button').click

# Better
click_button 'Add to cart'
```

A selector that picks by position (`QCR-S001/position`). Prefer role, label or test id selectors. For Playwright suites, qa-core-heal can repair many broken locators at once.

```ruby
# Bad
find('.inventory_list > div:nth-child(2) button').click

# Better
find('[data-test="add-to-cart-sauce-labs-backpack"]').click
```

A generated class or id (`QCR-S001/generated`). Prefer role, label or test id selectors. For Playwright suites, qa-core-heal can repair many broken locators at once.

```ruby
# Bad
find('.css-1q2w3e4').click

# Better
click_button 'Checkout'
```

A selector that follows the page structure through 4 or more levels (`QCR-S001/deep`). Prefer role, label or test id selectors. For Playwright suites, qa-core-heal can repair many broken locators at once.

```ruby
# Bad
find('#root > div > main > section > button').click

# Better
click_button 'Checkout'
```

A pick by position in a list (info) (`QCR-S001/pick`). Pick the element by something it shows, such as its text, a role with a name or a test id, not by its place in a list.

```ruby
# Bad
all('.inventory_item')[2].click_button('Add to cart')

# Better
find('.inventory_item', text: 'Sauce Labs Backpack').click_button('Add to cart')
```

A catch block that hides a failed assertion (`QCR-E001`). Take the expectation out of begin/rescue, or raise again in the rescue clause. rescue Exception catches a failed RSpec expectation, and a bare rescue catches a failed Capybara assert_ method.

```ruby
# Bad
begin
  expect(page).to have_content('Thank you for your order!')
rescue Exception => e
  puts e.message
end

# Better
expect(page).to have_content('Thank you for your order!')
```

A focused test or suite (`QCR-F001`). Remove the focus before you commit: fit, fdescribe, fscenario and focus: true. To stop it from coming back, let CI fail on focused examples, for example with config.filter_run_when_matching :focus only outside CI.

```ruby
# Bad
fit 'adds an item' do
  # ...
end

# Better
it 'adds an item' do
  # ...
end
```

A skipped test or suite, a to-do, or a fixme (`QCR-F002`). Turn the example back on, or delete it. If it has to wait, skip it on a condition and say why, with the ticket that tracks it.

```ruby
# Bad
xit 'rejects an empty password' do
  # ...
end

# Better
it 'uploads a file' do
  skip 'the file picker is not supported on Windows CI' if Gem.win_platform?
  # ...
end
```

An expected failure (info) (`QCR-F002/expected-failure`). Say which bug makes the test fail and where it is tracked, and remove the mark when the bug is fixed.

```ruby
# Bad
pending 'rounds the tax up' do
  # ...
end

# Better
# Fails until SHOP-142 is fixed: the tax is rounded down.
pending 'rounds the tax up' do
  # ...
end
```

A test with the same body as another test (`QCR-D001`). Delete the copy, or change it so that it checks another case. For the same steps with other data, write one parameterized test.

```ruby
# Bad
it 'logs in' do
  login('standard_user')
  expect(page).to have_current_path('/inventory.html')
end

it 'logs in as the standard user' do
  login('standard_user')
  expect(page).to have_current_path('/inventory.html')
end

# Better
%w[standard_user performance_glitch_user].each do |user|
  it "logs in as #{user}" do
    login(user)
    expect(page).to have_current_path('/inventory.html')
  end
end
```

Two tests with the same title in one file (`QCR-D001/title`). Give each test a title that says what it checks, so that a failure report points to one test.

```ruby
# Bad
it 'adds an item' do
  expect(Cart.new.add('backpack').items.size).to eq(1)
end

it 'adds an item' do
  expect(Cart.new.add('backpack').add('onesie').total).to eq(37.98)
end

# Better
it 'adds an item' do
  expect(Cart.new.add('backpack').items.size).to eq(1)
end

it 'adds the prices of two items' do
  expect(Cart.new.add('backpack').add('onesie').total).to eq(37.98)
end
```

A test with only snapshot assertions (`QCR-P001`). Add assertions on the values that matter, so that the test says what must be true. Keep the snapshot next to them if it helps.

```ruby
# Bad
expect(order.to_h).to match_snapshot('order')

# Better
expect(order.to_h).to match_snapshot('order')
expect(order.to_h[:total]).to eq(15.98)
```

Fake timers that are never switched back (`QCR-C001/timers`). Freeze time with a block, or call Timecop.return in an after hook.

```ruby
# Bad
Timecop.freeze(Time.utc(2026, 11, 27))

# Better
Timecop.freeze(Time.utc(2026, 11, 27)) do
  expect(Sale.active?).to be(true)
end
```

An environment variable that is never set back (`QCR-C001/env`). Set the variable for one example only, with ClimateControl.modify or an around hook that puts the old value back.

```ruby
# Bad
ENV['SHOP_API_HOST'] = 'https://api.example.test'

# Better
around do |example|
  ClimateControl.modify(SHOP_API_HOST: 'https://api.example.test') { example.run }
end
```

A browser, context, page or client that is never closed (`QCR-C001/handle`). Close what the test opens: quit the driver in an after hook or an ensure clause, and use the block form of Tempfile.create and File.open.

```ruby
# Bad
driver = Selenium::WebDriver.for :chrome

# Better
driver = Selenium::WebDriver.for :chrome
# ...
ensure
  driver&.quit
```

Test data that is never deleted (info) (`QCR-C001/data`). Delete what the test creates, in the test or in an after hook, so that the next run starts from the same data.

```ruby
# Bad
post '/orders', order.to_json

# Better
post '/orders', order.to_json
delete "/orders/#{JSON.parse(last_response.body)['id']}"
```

A group of tests with happy paths only (`QCR-N001`). Add at least one test for what must not work: bad input, a missing value, or a failure of something the code depends on.

```ruby
# Bad
describe '#apply' do
  it 'applies ten percent' do
    expect(Discount.apply(100, 'SAVE10')).to eq(90)
  end

  it 'applies twenty percent' do
    expect(Discount.apply(100, 'SAVE20')).to eq(80)
  end
end

# Better
describe '#apply' do
  it 'applies ten percent' do
    expect(Discount.apply(100, 'SAVE10')).to eq(90)
  end

  it 'rejects an unknown code' do
    expect { Discount.apply(100, 'NOPE') }.to raise_error(Discount::Unknown)
  end
end
```

The code under test is mocked (`QCR-M001/subject`). Double what the class under test depends on, not the class itself. Make the real object with described_class.new.

```ruby
# Bad
let(:cart) { instance_double(Cart, total: 42) }

# Better
let(:tax) { instance_double(TaxTable, rate: 0) }
let(:cart) { described_class.new(tax: tax) }
```

A stubbed function is called and checked (`QCR-M001/stubbed`). Call the real method and check what it returns. Stub only what it depends on.

```ruby
# Bad
allow(cart).to receive(:total).and_return(42)
expect(cart.total).to eq(42)

# Better
allow(tax).to receive(:rate).and_return(0)
expect(cart.total).to eq(42)
```

A test that checks only calls on mocks (warn) (`QCR-M001/calls-only`). Also check a result: what the code returns, what it saves, or what the user sees.

```ruby
# Bad
checkout.pay(cart)
expect(mailer).to have_received(:deliver)

# Better
receipt = checkout.pay(cart)
expect(receipt.status).to eq(:paid)
expect(mailer).to have_received(:deliver)
```

Every network request is faked (warn) (`QCR-M001/network`). Fake only the requests this test is about, and let the others go to the real server or to a test server.

```ruby
# Bad
stub_request(:any, /.*/).to_return(body: '[]')
expect(page).to have_no_css('.inventory_item')

# Better
stub_request(:get, 'https://api.example.test/recommendations').to_return(body: '[]')
expect(page).to have_css('.inventory_item', count: 6)
```

A suppression with no reason (`QCR-X002`). Say why the rule does not apply here, after two dashes. A suppression with a reason is one that a reviewer can agree or disagree with.

```ruby
# Bad
# qa-core-review-disable-next-line QCR-W001
sleep 1

# Better
# qa-core-review-disable-next-line QCR-W001 -- the animation has no event to wait for
sleep 1
```

## Robot Framework examples

The same rules, in Robot Framework. A check is a keyword with the word `should` in its name (`Element Text Should Be`, `Login Should Succeed`), a user keyword that runs a check at any depth, a Browser library getter with an assertion operator (`Get Title    ==    Swag Labs`), or a request with `expected_status`. `Sleep` is a fixed wait. `[Tags]    robot:skip` turns a test off; a plain `skip` tag does not.

A test with no assertion (`QCR-A001`). Add an assertion that checks the value the code returns or the state it changes, for example a return value, a field, a response body or a visible element.

```
User can check out
    Go To    https://www.saucedemo.com
```

```
User can check out
    Go To    https://www.saucedemo.com
    Should Be Equal    ${total}    32.39
```

An assertion whose result is fixed by the code itself (`QCR-A002`). Check a value that the code under test produced, against the value you expect.

```
Should Be Equal    1    1
```

```
Should Be Equal    ${total}    32.39
```

An assertion that is started and never finished (`QCR-A003/incomplete`). Give the keyword the value it must compare with. A `...` row continues the row above, so a long expected value can go there.

```
Should Be Equal    ${message}
```

```
Should Be Equal    ${message}
    ...    Epic sadface: Username is required
```

An assertion after a return or a throw (`QCR-A003/unreachable`). Move the check before Fail, Pass Execution or RETURN, or remove the early exit.

```
Pass Execution    done
    Element Text Should Be    css=.shopping_cart_badge    1
```

```
Element Text Should Be    css=.shopping_cart_badge    1
```

A count compared with zero in a way that is always true (`QCR-A003/count`). Compare the count with the number you expect, or check that it is greater than zero.

```
Get Element Count    css=.inventory_item    >=    0
```

```
Get Element Count    css=.inventory_item    ==    6
```

Every assertion is inside a condition, a loop or a callback (`QCR-A004`). Check outside the IF or FOR, or fail when the branch is not taken. Run Keyword If is an IF too.

```
IF    ${tax_shown}
        Element Should Contain    css=.summary_tax_label    Tax
    END
```

```
Element Should Contain    css=.summary_tax_label    Tax
```

A fixed sleep (`QCR-W001`). Wait for the page to contain the text, or for an element to be visible. Sleep always waits the full time.

```
Sleep    2s
```

```
Wait Until Page Contains    Products
```

An XPath that depends on layout (`QCR-S001/xpath`). Prefer an id or a test id. An XPath that walks from /html/body breaks when the layout changes.

```
Click Element    xpath=/html/body/div/div[1]/button
```

```
Click Element    id=login-button
```

A catch block that hides a failed assertion (`QCR-E001`). Take the check out of TRY, Run Keyword And Ignore Error or Run Keyword And Return Status, or check the result they give back. A handler that only logs lets the test pass.

```
Run Keyword And Ignore Error    Title Should Be    Swag Labs
```

```
Title Should Be    Swag Labs
```

A skipped test or suite, a to-do, or a fixme (`QCR-F002`). Remove the robot:skip tag, or skip only when a condition holds, with Skip If and the reason.

```
[Tags]    robot:skip
```

```
Skip If    '${BROWSER}' == 'firefox'    the coupon field differs on Firefox
```

A test with the same body as another test (`QCR-D001`). Delete the copy, or make it test another case. For many rows of the same steps, use a Test Template.

```
Add the backpack
    Add To Cart    sauce-labs-backpack
    Cart Badge Should Show "1"

Add the backpack again
    Add To Cart    sauce-labs-backpack
    Cart Badge Should Show "1"
```

```
Add the backpack
    Add To Cart    sauce-labs-backpack
    Cart Badge Should Show "1"

Add the bike light
    Add To Cart    sauce-labs-bike-light
    Cart Badge Should Show "1"
```

A browser, context, page or client that is never closed (`QCR-C001/handle`). Close the browser in the test or in Test Teardown, so it is closed when the test fails too.

```
Open Browser    https://www.saucedemo.com    chrome
```

```
Open Browser    https://www.saucedemo.com    chrome
    Title Should Be    Swag Labs
    Close Browser
```

A group of tests with happy paths only (`QCR-N001`). Add at least one test for what must not work: bad input, a missing value, or a failure of something the code depends on.

```
*** Test Cases ***
Standard user logs in
    Login As    standard_user
    Login Should Succeed

Problem user logs in
    Login As    problem_user
    Login Should Succeed
```

```
*** Test Cases ***
Standard user logs in
    Login As    standard_user
    Login Should Succeed

Locked user is rejected
    Login As    locked_out_user
    Login Should Fail With "Sorry, this user has been locked out."
```

A suppression with no reason (`QCR-X002`). Say why the rule does not apply here, after two dashes. A suppression with a reason is one that a reviewer can agree or disagree with.

```
# qa-core-review-disable-next-line QCR-W001
    Sleep    1s
```

```
# qa-core-review-disable-next-line QCR-W001 -- the animation has no event to wait for
    Sleep    1s
```

## Go examples

The same rules, in Go. A test is `func TestX(t *testing.T)` in a `_test.go` file, a `t.Run` subtest with a name written out, or a `Test` method of a testify suite. Go has no assertion statement: `if got != want { t.Errorf(...) }` is the check, so the `if` around a fail call is not a condition around the check (`QCR-A004`); a second `if` around it, a loop over results, a handler or a goroutine is. A testify `assert` or `require` call, `s.Equal` in a suite, a gomock `EXPECT()` that is not `AnyTimes()`, and a testify mock `AssertExpectations` are checks too. `t.Log` is not. A helper counts when it checks a value; one that only calls `t.Fatal` when its setup returns an error does not. Go has no try block, and `t.Fatal` and `require` stop a test with `runtime.Goexit`, which `recover` does not catch, so `QCR-E001` does not apply. There is no selector vocabulary for Go yet, so `QCR-S001` does not run.

A test with no assertion (`QCR-A001`). Compare what the code returns with what you expect, and call t.Errorf or t.Fatalf when they differ, or use a testify assert or require check. t.Log only prints.

```go
func TestAddItem(t *testing.T) {
    c := cart.New()
    c.Add("sauce-labs-backpack", 1)
}
```

```go
func TestAddItem(t *testing.T) {
    c := cart.New()
    c.Add("sauce-labs-backpack", 1)
    if got := c.Total(); got != 2999 {
        t.Errorf("Total() = %d, want 2999", got)
    }
}
```

An assertion whose result is fixed by the code itself (`QCR-A002`). Check a value that the code under test produced, against the value you expect.

```go
want := got
if got != want {
    t.Errorf("got %d, want %d", got, want)
}
assert.True(t, true)
```

```go
if got := c.Total(); got != 2999 {
    t.Errorf("Total() = %d, want 2999", got)
}
assert.Equal(t, 2999, c.Total())
```

An assertion after a return or a throw (`QCR-A003/unreachable`). Move the check before the return, t.Fatal or t.FailNow, or remove the early exit.

```go
t.Fatal("not built yet")
assert.Equal(t, 1, c.Len())
```

```go
assert.Equal(t, 1, c.Len())
```

A count compared with zero in a way that is always true (`QCR-A003/count`). Compare the count with the number you expect, or check that it is greater than zero.

```go
assert.GreaterOrEqual(t, len(items), 0)
if len(items) < 0 {
    t.Error("no items")
}
```

```go
assert.Len(t, items, 6)
```

Every assertion is inside a condition, a loop or a callback (`QCR-A004`). Check the length of the list before the loop, or check outside the condition. In a table test, range over rows written in the test.

```go
for _, p := range svc.List() {
    if p.Price <= 0 {
        t.Errorf("%s has no price", p.SKU)
    }
}
```

```go
products := svc.List()
require.Len(t, products, 6)
for _, p := range products {
    assert.Positive(t, p.Price, p.SKU)
}
```

A fixed sleep (`QCR-W001`). Wait for the condition instead: require.Eventually, a channel the code closes when it is done, or a fake clock. time.Sleep always waits the full time.

```go
go worker.Run()
time.Sleep(2 * time.Second)
assert.Equal(t, "SHIPPED", order.Status())
```

```go
go worker.Run()
require.Eventually(t, func() bool { return order.Status() == "SHIPPED" }, 2*time.Second, 20*time.Millisecond)
```

A skipped test or suite, a to-do, or a fixme (`QCR-F002`). Remove the t.Skip, or skip only when a condition holds, with the reason: if testing.Short() { t.Skip("...") }.

```go
t.Skip("flaky")
```

```go
if testing.Short() {
    t.Skip("calls https://api.example.test")
}
```

A test with the same body as another test (`QCR-D001`). Delete the copy, or make it test another case. For many inputs to the same steps, write a table test with t.Run.

```go
func TestStandardRate(t *testing.T) { ... }
func TestStandardRateUS(t *testing.T) { ... } // the same body
```

```go
for _, tt := range []struct{ name, country string; want int64 }{
    {"domestic", "US", 599},
    {"international", "DE", 1899},
} {
    t.Run(tt.name, func(t *testing.T) { ... })
}
```

An environment variable that is never set back (`QCR-C001/env`). Use t.Setenv, which sets the variable back when the test ends.

```go
os.Setenv("API_URL", srv.URL)
```

```go
t.Setenv("API_URL", srv.URL)
```

A browser, context, page or client that is never closed (`QCR-C001/handle`). Close it with defer or t.Cleanup right after it is made, or in TearDownTest of the suite.

```go
srv := httptest.NewServer(handler)
```

```go
srv := httptest.NewServer(handler)
t.Cleanup(srv.Close)
```

A group of tests with happy paths only (`QCR-N001`). Add at least one test for what must not work: bad input, a missing value, or a failure of something the code depends on.

```go
func TestApplyTenPercent(t *testing.T) { ... }
func TestApplyTwentyPercent(t *testing.T) { ... }
```

```go
func TestApplyRejectsUnknownCode(t *testing.T) {
    _, err := pricing.Apply(10000, "NOPE")
    require.ErrorIs(t, err, pricing.ErrUnknownCode)
}
```

A test that checks only calls on mocks (warn) (`QCR-M001/calls-only`). Also check a result: what the code returns, what it saves, or what the user sees.

```go
gw.On("Charge", mock.Anything, int64(3239)).Return("ch_1", nil)
_, _ = svc.Pay(ctx, card, 3239)
gw.AssertExpectations(t)
```

```go
gw.On("Charge", mock.Anything, int64(3239)).Return("ch_1", nil)
receipt, err := svc.Pay(ctx, card, 3239)
require.NoError(t, err)
assert.Equal(t, "ch_1", receipt.ChargeID)
gw.AssertExpectations(t)
```

A suppression with no reason (`QCR-X002`). Say why the rule does not apply here, after two dashes. A suppression with a reason is one that a reviewer can agree or disagree with.

```go
// qa-core-review-disable-next-line QCR-W001
time.Sleep(10 * time.Millisecond)
```

```go
// qa-core-review-disable-next-line QCR-W001 -- the cache has no clock to inject
time.Sleep(10 * time.Millisecond)
```

## C# examples

The same rules, in C# with NUnit, xUnit, MSTest, Playwright for .NET and Selenium. A check is a call on `Assert`, `ClassicAssert`, `StringAssert` or `CollectionAssert`, an NUnit `Assert.That` with a constraint, a FluentAssertions chain after `.Should()`, a Shouldly `Should...` method, a Playwright `Expect(...)` matcher, a Moq `Verify` or an NSubstitute `Received()` call. A failed assertion is an exception, so `catch (Exception)` and a bare `catch` hide it. `[Ignore]`, `[Explicit]` and `[Fact(Skip = ...)]` turn a test off; `Assume.That`, `[Platform]` and `Skip.If` are conditions.

A test with no assertion (`QCR-A001`). Add an assertion that checks the value the code returns or the state it changes, for example a return value, a field, a response body or a visible element.

```csharp
[Test]
public void UserCanLogIn()
{
    driver.Navigate().GoToUrl("https://www.saucedemo.com");
    driver.FindElement(By.Id("login-button")).Click();
}
```

```csharp
[Test]
public void UserCanLogIn()
{
    driver.Navigate().GoToUrl("https://www.saucedemo.com");
    driver.FindElement(By.Id("login-button")).Click();
    Assert.That(driver.FindElement(By.ClassName("title")).Text, Is.EqualTo("Products"));
}
```

An assertion whose result is fixed by the code itself (`QCR-A002`). Check a value that the code under test produced, against the value you expect.

```csharp
Assert.IsTrue(true);
Assert.That(cart.Total, Is.EqualTo(cart.Total));
```

```csharp
Assert.That(cart.Items, Has.Member(item));
Assert.That(cart.Total, Is.EqualTo(29.99m));
```

An assertion that is started and never finished (`QCR-A003/incomplete`). Finish the assertion: call a check after Should(), such as Be(...) or BeTrue(); name the call after Received() (sub.Received().Send(...)); give Expect(...) a matcher such as ToBeVisibleAsync().

```csharp
cart.Total.Should();
mailer.Received();
```

```csharp
cart.Total.Should().Be(29.99m);
mailer.Received().Send("ada@example.test");
```

An assertion after a return or a throw (`QCR-A003/unreachable`). Move the assertion before the return, throw or Assert.Pass(), or remove the early exit.

```csharp
Assert.Pass("done");
Assert.That(cart.Count, Is.EqualTo(1));
```

```csharp
Assert.That(cart.Count, Is.EqualTo(1));
```

An async assertion that is not awaited (`QCR-A003/unawaited`). Put await before the assertion and make the test async Task. Playwright Expect(...) matchers, and Assert.ThrowsAsync of xUnit and MSTest, return a task that is lost without await.

```csharp
Expect(Page.GetByRole(AriaRole.Button, new() { Name = "Checkout" })).ToBeVisibleAsync();
Assert.ThrowsAsync<InvalidOperationException>(() => orders.PayAsync("o-9"));
```

```csharp
await Expect(Page.GetByRole(AriaRole.Button, new() { Name = "Checkout" })).ToBeVisibleAsync();
await Assert.ThrowsAsync<InvalidOperationException>(() => orders.PayAsync("o-9"));
```

A check that a locator object exists (`QCR-A003/locator`). Check what the element shows or does, for example Displayed or its Text. FindElement never gives null (it throws when the element is missing), and a Playwright locator exists before the element does.

```csharp
Assert.IsNotNull(driver.FindElement(By.Id("checkout")));
```

```csharp
Assert.IsTrue(driver.FindElement(By.Id("checkout")).Displayed);
await Expect(Page.Locator("#checkout")).ToBeVisibleAsync();
```

A count compared with zero in a way that is always true (`QCR-A003/count`). Compare the count with the number you expect, or check that it is greater than zero.

```csharp
Assert.That(rows.Count, Is.GreaterThanOrEqualTo(0));
```

```csharp
Assert.That(rows, Has.Count.EqualTo(3));
```

A check on a mock that does not exist or is never called (`QCR-A003/mock`). Name the call you expect after Received(): mailer.Received(1).Send(...). mailer.Received() by itself checks nothing.

```csharp
mailer.Received();
```

```csharp
mailer.Received(1).Send("ada@example.test", Arg.Any<string>());
```

Every assertion is inside a condition, a loop or a callback (`QCR-A004`). Assert without the condition, or first check that there is something to check: for example the length of the list before the loop.

```csharp
foreach (var item in api.Items())
{
    Assert.That(item.Price, Is.GreaterThan(0m));
}
```

```csharp
var items = api.Items();
Assert.That(items, Is.Not.Empty);
Assert.That(items.Select(i => i.Price), Is.All.GreaterThan(0m));
```

A fixed sleep (`QCR-W001`). Wait for a condition instead: a web-first assertion, an explicit wait (WebDriverWait, waitForResponse) or a polling helper. For timing failures that come and go, see qa-core-flaky.

```csharp
driver.FindElement(By.Id("add-to-cart-sauce-labs-backpack")).Click();
Thread.Sleep(3000);
```

```csharp
driver.FindElement(By.Id("add-to-cart-sauce-labs-backpack")).Click();
new WebDriverWait(driver, TimeSpan.FromSeconds(10)).Until(d => d.FindElement(By.ClassName("shopping_cart_badge")).Text == "1");
await Expect(Page.Locator(".shopping_cart_badge")).ToHaveTextAsync("1");
```

A long implicit wait (info) (`QCR-W001/implicit`). Keep the implicit wait at 0 or short, and wait for each condition where the test needs it.

```csharp
driver.Manage().Timeouts().ImplicitWait = TimeSpan.FromSeconds(30);
```

```csharp
new WebDriverWait(driver, TimeSpan.FromSeconds(10)).Until(d => d.FindElement(By.Id("checkout")).Displayed);
```

An XPath that depends on layout (`QCR-S001/xpath`). Prefer role, label or test id selectors. For Playwright suites, qa-core-heal can repair many broken locators at once.

```csharp
driver.FindElement(By.XPath("//div[3]/div[2]/button[2]")).Click();
```

```csharp
driver.FindElement(By.CssSelector("[data-test='add-to-cart-sauce-labs-backpack']")).Click();
```

A selector that picks by position (`QCR-S001/position`). Prefer role, label or test id selectors. For Playwright suites, qa-core-heal can repair many broken locators at once.

```csharp
await Page.Locator("#root > div > div:nth-child(2) > button").ClickAsync();
```

```csharp
await Page.GetByRole(AriaRole.Button, new() { Name = "Add to cart" }).ClickAsync();
```

A generated class or id (`QCR-S001/generated`). Prefer role, label or test id selectors. For Playwright suites, qa-core-heal can repair many broken locators at once.

```csharp
driver.FindElement(By.ClassName("css-1q2w3e4")).Click();
```

```csharp
driver.FindElement(By.CssSelector("[data-test='checkout']")).Click();
```

A selector that follows the page structure through 4 or more levels (`QCR-S001/deep`). Prefer role, label or test id selectors. For Playwright suites, qa-core-heal can repair many broken locators at once.

```csharp
await Page.Locator("main > div > ul > li > span > a").ClickAsync();
```

```csharp
await Page.GetByRole(AriaRole.Link, new() { Name = "Sauce Labs Backpack" }).ClickAsync();
```

A pick by position in a list (info) (`QCR-S001/pick`). Pick the element by something it shows, such as its text, a role with a name or a test id, not by its place in a list.

```csharp
driver.FindElements(By.ClassName("inventory_item_name"))[2].Click();
```

```csharp
driver.FindElement(By.LinkText("Sauce Labs Bolt T-Shirt")).Click();
```

A catch block that hides a failed assertion (`QCR-E001`). Take the assertion out of the try block, or rethrow with throw; in the catch. In C# a failed assertion is an exception (AssertionException, XunitException, AssertFailedException), so catch (Exception) and a bare catch hide it.

```csharp
try
{
    Assert.That(total.Text, Is.EqualTo("$32.39"));
}
catch (Exception e)
{
    Console.WriteLine(e.Message);
}
```

```csharp
Assert.That(total.Text, Is.EqualTo("$32.39"));
```

A skipped test or suite, a to-do, or a fixme (`QCR-F002`). Run the test again, or delete it. To skip only where it cannot run, use a condition: Assume.That(...), [Platform(...)], or Skip.If(...) with a reason.

```csharp
[Test, Ignore("flaky")]
public void RejectsEmptyPassword() { }
```

```csharp
[Fact(Skip = "File picker is not supported on Windows CI", SkipWhen = nameof(OnWindows))]
public void UploadsAFile() { }
```

A test with the same body as another test (`QCR-D001`). Delete the copy, or turn the copies into one data-driven test: [TestCase] in NUnit, [Theory] with [InlineData] in xUnit, [DataRow] in MSTest.

```csharp
[Test] public void LoginWorks() { LogIn("standard_user"); AssertOnInventory(); }
[Test] public void LoginWorksAgain() { LogIn("standard_user"); AssertOnInventory(); }
```

```csharp
[TestCase("standard_user")]
[TestCase("performance_glitch_user")]
public void LoginWorks(string user) { LogIn(user); AssertOnInventory(); }
```

A test with only snapshot assertions (`QCR-P001`). Add assertions on the values that matter, so that the test says what must be true. Keep the snapshot next to them if it helps.

```csharp
return Verifier.Verify(invoice.ToText());
```

```csharp
invoice.ToText().Should().Contain("Total: $32.39");
await Verifier.Verify(invoice.ToText());
```

An environment variable that is never set back (`QCR-C001/env`). Set the variable back in an afterEach hook, or use the stub helper of the runner and undo it there.

```csharp
Environment.SetEnvironmentVariable("SHOP_BETA_PRICING", "1");
```

```csharp
[TearDown]
public void ResetFlags() => Environment.SetEnvironmentVariable("SHOP_BETA_PRICING", null);
```

A browser, context, page or client that is never closed (`QCR-C001/handle`). Quit the driver or close the browser in the test, in [TearDown], [TestCleanup] or Dispose(), or declare it with using.

```csharp
var driver = new FirefoxDriver();
driver.Navigate().GoToUrl("https://www.saucedemo.com");
```

```csharp
using var driver = new FirefoxDriver();
driver.Navigate().GoToUrl("https://www.saucedemo.com");
```

Test data that is never deleted (info) (`QCR-C001/data`). Delete what the test creates, in the test or in an after hook, so that the next run starts from the same data.

```csharp
var response = await client.PostAsJsonAsync("/orders", order);
```

```csharp
var response = await client.PostAsJsonAsync("/orders", order);
var created = await response.Content.ReadFromJsonAsync<OrderDto>();
await client.DeleteAsync($"/orders/{created!.Id}");
```

A group of tests with happy paths only (`QCR-N001`). Add at least one test for what must not work: bad input, a missing value, or a failure of something the code depends on.

```csharp
[Test] public void AppliesTenPercent() => Assert.That(discounts.Apply(100m, "SAVE10"), Is.EqualTo(90m));
[Test] public void AppliesTwentyPercent() => Assert.That(discounts.Apply(100m, "SAVE20"), Is.EqualTo(80m));
```

```csharp
[Test] public void RejectsAnUnknownCode() => Assert.Throws<InvalidCouponException>(() => discounts.Apply(100m, "NOPE"));
```

The code under test is mocked (`QCR-M001/subject`). Mock what the code under test depends on, not the code under test itself.

```csharp
var service = new Mock<IDiscountService>();
service.Setup(s => s.Apply(100m, "SAVE10")).Returns(90m);
```

```csharp
var coupons = new Mock<ICouponRepository>();
var service = new DiscountService(coupons.Object);
```

A stubbed function is called and checked (`QCR-M001/stubbed`). Call the real function and check what it returns. Give fixed replies only to the things it depends on.

```csharp
repository.FindById(3).Returns(new User("kim"));
repository.FindById(3).Name.Should().Be("kim");
```

```csharp
repository.FindById(3).Returns(new User("kim"));
service.DisplayName(3).Should().Be("kim");
```

A test that checks only calls on mocks (warn) (`QCR-M001/calls-only`). Also check a result: what the code returns, what it saves, or what the user sees.

```csharp
service.Register("ada@example.test");
mailer.Received(1).Send(Arg.Any<Mail>());
```

```csharp
var user = service.Register("ada@example.test");
user.IsActive.Should().BeFalse();
mailer.Received(1).Send(Arg.Any<Mail>());
```

Every network request is faked (warn) (`QCR-M001/network`). Fake only the requests this test is about, and let the others go to the real server or to a test server.

```csharp
await Page.RouteAsync("**/*", route => route.FulfillAsync(new() { Body = "<h1>Products</h1>" }));
```

```csharp
await Page.RouteAsync("**/api/recommendations", route => route.FulfillAsync(new() { Json = new[] { "backpack" } }));
```

A suppression with no reason (`QCR-X002`). Say why the rule does not apply here, after two dashes. A suppression with a reason is one that a reviewer can agree or disagree with.

```csharp
// qa-core-review-disable-next-line QCR-W001
Thread.Sleep(500);
```

```csharp
// qa-core-review-disable-next-line QCR-W001 -- the animation has no event to wait for
Thread.Sleep(500);
```

## PHP examples

The same rules, in PHP with PHPUnit, Laravel's test helpers, Laravel Dusk, Symfony Panther and php-webdriver. A check is a PHPUnit assertion on `$this`, `self::`, `static::` or `Assert::` (`assertSame`, `assertThat` with a constraint, `fail`, `expectException`), any `assert...` call on a response, a Dusk browser or a page object, a PHPUnit mock expectation with a count (`expects($this->once())`, not `any()`), a Mockery count (`shouldReceive('x')->once()`) or spy check, a Prophecy `shouldBeCalled()`, or a Laravel fake check such as `Mail::assertSent()`. A failed assertion throws `AssertionFailedError`, an `Exception`, so `catch (Exception)`, `catch (RuntimeException)` and `catch (Throwable)` hide it; a class name is read the way PHP reads it, after the `use` statements and the namespace. An unconditional `markTestSkipped()` or `markTestIncomplete()` turns a test off; under an `if`, and with `#[Requires...]` attributes or `@requires`, it is a condition. Pest and Codeception files are listed for LLM review and get no static finding.

A test with no assertion (`QCR-A001`). Add an assertion that checks the value the code returns or the state it changes, for example a return value, a field, a response body or a visible element.

```php
public function testUserCanLogIn(): void
{
    $this->driver->get('https://www.saucedemo.com');
    $this->driver->findElement(WebDriverBy::id('login-button'))->click();
}
```

```php
public function testUserCanLogIn(): void
{
    $this->driver->get('https://www.saucedemo.com');
    $this->driver->findElement(WebDriverBy::id('login-button'))->click();
    $this->assertSame('Products', $this->driver->findElement(WebDriverBy::className('title'))->getText());
}
```

An assertion whose result is fixed by the code itself (`QCR-A002`). Check a value that the code under test produced, against the value you expect.

```php
$this->assertTrue(true);
$this->assertSame($cart->total(), $cart->total());
```

```php
$this->assertContains('sauce-labs-backpack', $cart->skus());
$this->assertSame(2999, $cart->total());
```

An assertion after a return or a throw (`QCR-A003/unreachable`). Move the assertion above the return, the throw or the $this->fail() call, or take the early exit out.

```php
return;
$this->assertCount(1, $cart->lines());
```

```php
$this->assertCount(1, $cart->lines());
```

A check that a locator object exists (`QCR-A003/locator`). Check what the element shows or does, for example isDisplayed() or getText(). findElement() never returns null: it throws when the element is missing.

```php
$this->assertNotNull($this->driver->findElement(WebDriverBy::id('checkout')));
```

```php
$this->assertTrue($this->driver->findElement(WebDriverBy::id('checkout'))->isDisplayed());
```

A count compared with zero in a way that is always true (`QCR-A003/count`). Compare the count with the number you expect, or check that it is greater than zero.

```php
$this->assertGreaterThanOrEqual(0, count($rows));
```

```php
$this->assertCount(3, $rows);
```

A list or object literal checked for being truthy (`QCR-A003/collection`). Check the value itself. An array that is written out with items is always truthy.

```php
$this->assertTrue([$cart->total(), 42]);
```

```php
$this->assertSame(42, $cart->total());
```

Every assertion is inside a condition, a loop or a callback (`QCR-A004`). Check outside the if or the loop, or first check that there is something to loop over, for example with assertNotEmpty() or assertCount().

```php
foreach ($this->getJson('/api/products')->json('data') as $product) {
    $this->assertGreaterThan(0, $product['price']);
}
```

```php
$products = $this->getJson('/api/products')->json('data');
$this->assertCount(3, $products);
$this->assertContainsOnly('int', array_column($products, 'price'));
```

A fixed sleep (`QCR-W001`). Wait for a condition instead: $driver->wait(10)->until(...) in php-webdriver, waitFor() or waitForText() in Dusk and Panther, or an injected clock for time-based code. For timing failures that come and go, see qa-core-flaky.

```php
$this->driver->findElement(WebDriverBy::id('add-to-cart-sauce-labs-backpack'))->click();
sleep(3);
```

```php
$this->driver->findElement(WebDriverBy::id('add-to-cart-sauce-labs-backpack'))->click();
$this->driver->wait(10)->until(WebDriverExpectedCondition::elementTextIs(WebDriverBy::className('shopping_cart_badge'), '1'));
$browser->waitForText('Products');
```

A long implicit wait (info) (`QCR-W001/implicit`). Keep the implicit wait at 0 or short, and wait for each condition where the test needs it.

```php
$this->driver->manage()->timeouts()->implicitlyWait(30);
```

```php
$this->driver->wait(10)->until(WebDriverExpectedCondition::visibilityOfElementLocated(WebDriverBy::id('checkout')));
```

An XPath that depends on layout (`QCR-S001/xpath`). Prefer role, label or test id selectors. For Playwright suites, qa-core-heal can repair many broken locators at once.

```php
$this->driver->findElement(WebDriverBy::xpath('//div[3]/div[2]/button[2]'))->click();
```

```php
$this->driver->findElement(WebDriverBy::cssSelector('[data-test="add-to-cart-sauce-labs-backpack"]'))->click();
```

A selector that picks by position (`QCR-S001/position`). Prefer role, label or test id selectors. For Playwright suites, qa-core-heal can repair many broken locators at once.

```php
$browser->click('#app > div > div:nth-child(2) > button');
```

```php
$browser->click('@add-to-cart');
```

A generated class or id (`QCR-S001/generated`). Prefer role, label or test id selectors. For Playwright suites, qa-core-heal can repair many broken locators at once.

```php
$this->driver->findElement(WebDriverBy::className('css-1q2w3e4'))->click();
```

```php
$this->driver->findElement(WebDriverBy::cssSelector('[data-test="checkout"]'))->click();
```

A selector that follows the page structure through 4 or more levels (`QCR-S001/deep`). Prefer role, label or test id selectors. For Playwright suites, qa-core-heal can repair many broken locators at once.

```php
$crawler->filter('main > div > ul > li > span > a')->click();
```

```php
$client->clickLink('Sauce Labs Backpack');
```

A pick by position in a list (info) (`QCR-S001/pick`). Pick the element by something it shows, such as its text, a role with a name or a test id, not by its place in a list.

```php
$this->driver->findElements(WebDriverBy::className('inventory_item_name'))[2]->click();
```

```php
$this->driver->findElement(WebDriverBy::linkText('Sauce Labs Bolt T-Shirt'))->click();
```

A catch block that hides a failed assertion (`QCR-E001`). Take the assertion out of the try block, or throw the error again in the catch. In PHPUnit a failed assertion throws AssertionFailedError, which is an Exception, so catch (Exception), catch (RuntimeException) and catch (Throwable) hide it.

```php
try {
    $this->assertSame('$32.39', $total->getText());
} catch (\Exception $e) {
    error_log($e->getMessage());
}
```

```php
$this->assertSame('$32.39', $total->getText());
```

A skipped test or suite, a to-do, or a fixme (`QCR-F002`). Run the test again, or delete it. To skip only where it cannot run, put markTestSkipped() under a condition, or use #[RequiresPhpExtension(...)] or #[RequiresOperatingSystemFamily(...)].

```php
public function testRejectsAnEmptyPassword(): void
{
    $this->markTestSkipped('flaky');
}
```

```php
#[RequiresOperatingSystemFamily('Linux')]
public function testUploadsAFile(): void
{
    // ...
}
```

A test with the same body as another test (`QCR-D001`). Delete the copy, or turn the copies into one test with a data provider: #[DataProvider('users')], or #[TestWith([...])] for a few cases.

```php
public function testLoginWorks(): void { $this->logIn('standard_user'); $this->assertOnInventory(); }
public function testLoginWorksAgain(): void { $this->logIn('standard_user'); $this->assertOnInventory(); }
```

```php
#[TestWith(['standard_user'])]
#[TestWith(['performance_glitch_user'])]
public function testLoginWorks(string $user): void { $this->logIn($user); $this->assertOnInventory(); }
```

A test with only snapshot assertions (`QCR-P001`). Add assertions on the values that matter, so that the test says what must be true. Keep the snapshot next to them if it helps.

```php
$this->assertMatchesSnapshot($renderer->text($order));
```

```php
$text = $renderer->text($order);
$this->assertStringContainsString('Total: $32.39', $text);
$this->assertMatchesSnapshot($text);
```

A test with only visual checks (info) (`QCR-P001/visual`). Look at each new baseline image before you commit it. One assertion on what the page must show makes a failure easier to read.

```php
$this->assertMatchesImageSnapshot($screenshot);
```

```php
$this->assertSame('Products', $this->driver->findElement(WebDriverBy::className('title'))->getText());
$this->assertMatchesImageSnapshot($screenshot);
```

An environment variable that is never set back (`QCR-C001/env`). Put the variable back in tearDown(): putenv('NAME') takes it out, unset($_ENV['NAME']) removes it from $_ENV.

```php
putenv('SHOP_BETA_PRICING=1');
```

```php
protected function tearDown(): void
{
    putenv('SHOP_BETA_PRICING');
}
```

A global that is never put back (`QCR-C001/global`). Take the handler back with restore_error_handler() or restore_exception_handler(), in the test or in tearDown().

```php
set_error_handler(fn () => true);
```

```php
set_error_handler(fn () => true);
try {
    $this->assertSame('ok', $parser->parse($input));
} finally {
    restore_error_handler();
}
```

A browser, context, page or client that is never closed (`QCR-C001/handle`). Quit the driver in the test, in tearDown() or tearDownAfterClass(), or in a finally block. A Panther client made with createPantherClient() is closed for you.

```php
$driver = RemoteWebDriver::create($host, DesiredCapabilities::firefox());
$driver->get('https://www.saucedemo.com');
```

```php
$driver = RemoteWebDriver::create($host, DesiredCapabilities::firefox());
try {
    $driver->get('https://www.saucedemo.com');
} finally {
    $driver->quit();
}
```

Test data that is never deleted (info) (`QCR-C001/data`). Delete what the test made, or let the database be reset after each test, for example with the RefreshDatabase or DatabaseTransactions trait in Laravel.

```php
$this->postJson('/api/orders', ['sku' => 'sauce-labs-backpack'])->assertCreated();
```

```php
use RefreshDatabase;

public function test_creates_an_order(): void
{
    $this->postJson('/api/orders', ['sku' => 'sauce-labs-backpack'])->assertCreated();
}
```

A group of tests with happy paths only (`QCR-N001`). Add at least one test for what must not work: bad input, a missing value, or a failure of something the code depends on.

```php
public function testAppliesTenPercent(): void { $this->assertSame(90, $this->discounts->apply(100, 'SAVE10')); }
public function testAppliesTwentyPercent(): void { $this->assertSame(80, $this->discounts->apply(100, 'SAVE20')); }
```

```php
public function testRejectsAnUnknownCode(): void
{
    $this->expectException(InvalidCoupon::class);
    $this->discounts->apply(100, 'NOPE');
}
```

The code under test is mocked (`QCR-M001/subject`). Mock what the code under test depends on, not the code under test itself.

```php
$service = $this->createMock(DiscountService::class);
$service->method('apply')->willReturn(90);
```

```php
$coupons = $this->createMock(CouponRepository::class);
$service = new DiscountService($coupons);
```

A stubbed function is called and checked (`QCR-M001/stubbed`). Call the real function and check what it returns. Give fixed replies only to the things it depends on.

```php
$this->users->method('find')->willReturn(new User(3, 'kim'));
$this->assertSame('kim', $this->users->find(3)->name());
```

```php
$this->users->method('find')->willReturn(new User(3, 'kim'));
$this->assertSame('kim', $this->service->displayName(3));
```

A test that checks only calls on mocks (warn) (`QCR-M001/calls-only`). Also check a result: what the code returns, what it saves, or what the user sees.

```php
$this->mailer->expects($this->once())->method('send');
$this->service->register('ada@example.test');
```

```php
$this->mailer->expects($this->once())->method('send');
$user = $this->service->register('ada@example.test');
$this->assertFalse($user->isActive());
```

Every import of the file is mocked (warn) (`QCR-M001/everything`). Keep the module under test real. Mock only what is slow, random or outside your control.

```php
$this->createMock(Cart::class);
$this->createMock(TaxTable::class);
$this->createMock(Clock::class);
```

```php
$taxes = $this->createMock(TaxTable::class);
$cart = new Cart($taxes, new FixedClock('2026-01-01'));
```

Every network request is faked (warn) (`QCR-M001/network`). Fake only the requests this test is about, and let the others go to the real server or to a test server.

```php
Http::fake();
$this->get('/products')->assertSee('Sauce Labs Backpack');
```

```php
Http::fake(['api.example.test/recommendations' => Http::response(['backpack'])]);
$this->get('/products')->assertSee('Sauce Labs Backpack');
```

A suppression with no reason (`QCR-X002`). Say why the rule does not apply here, after two dashes. A suppression with a reason is one that a reviewer can agree or disagree with.

```php
// qa-core-review-disable-next-line QCR-W001
usleep(500000);
```

```php
// qa-core-review-disable-next-line QCR-W001 -- the animation has no event to wait for
usleep(500000);
```

## Kotlin examples

The same rules, in Kotlin with JUnit 5 (JUnit 4 and TestNG too, through the Java vocabulary), kotlin.test and Kotest, with MockK, AssertJ, Selenium and REST Assured. A check is a JUnit or kotlin.test `assert...` call, a Kotest matcher (`total shouldBe 3`, `items.shouldBeEmpty()`, `shouldThrow<X> { }`), an AssertJ, AssertK, Truth or Strikt chain, a REST Assured check after `then()`, a MockK `verify { }` or `confirmVerified(...)`, or an Espresso `check(matches(...))`. A failed assertion is an `Error`, so `catch (e: Exception)` does not hide it, but `catch (e: Throwable)`, `catch (e: AssertionError)` and `runCatching { }` do. `@Disabled`, `@Ignore`, `xtest`, `xit`, a name that starts with `!` and `.config(enabled = false)` turn a test off; `fit`, `ftest`, `fdescribe` and a name that starts with `f:` focus it. `delay(...)` is a hard wait, except inside `runTest { }`, whose clock is virtual.

A test with no assertion (`QCR-A001`). Add an assertion that checks the value the code returns or the state it changes, for example a return value, a field, a response body or a visible element.

```kotlin
@Test
fun `user can log in`() {
    driver.get("https://www.saucedemo.com")
    driver.findElement(By.id("login-button")).click()
}
```

```kotlin
@Test
fun `user can log in`() {
    driver.get("https://www.saucedemo.com")
    driver.findElement(By.id("login-button")).click()
    assertEquals("Products", driver.findElement(By.className("title")).text)
}
```

An assertion whose result is fixed by the code itself (`QCR-A002`). Check a value that the code under test produced, against the value you expect.

```kotlin
assertTrue(true)
cart.total shouldBe cart.total
```

```kotlin
cart.items shouldContain item
cart.total shouldBe 29.99
```

An assertion that is started and never finished (`QCR-A003/incomplete`). Finish the assertion: call a check on assertThat(...), such as isEqualTo(...), or use a Kotest matcher such as shouldBe.

```kotlin
assertThat(cart.total)
```

```kotlin
assertThat(cart.total).isEqualTo(29.99)
```

An assertion after a return or a throw (`QCR-A003/unreachable`). Take out the return, throw or fail(...) before the assertion, such as a fail(...) left over from a test that was not written yet.

```kotlin
cart.add("apple")
fail("not written yet")
cart.items shouldHaveSize 1
```

```kotlin
cart.add("apple")
cart.items shouldHaveSize 1
```

A check that a locator object exists (`QCR-A003/locator`). Check what the element shows or does, for example isDisplayed or its text. findElement never gives null: it throws when the element is missing.

```kotlin
assertNotNull(driver.findElement(By.id("checkout")))
```

```kotlin
driver.findElement(By.id("checkout")).isDisplayed shouldBe true
```

A count compared with zero in a way that is always true (`QCR-A003/count`). Compare the count with the number you expect, or check that it is greater than zero.

```kotlin
rows.size shouldBeGreaterThanOrEqual 0
assertTrue(rows.size >= 0)
```

```kotlin
rows shouldHaveSize 3
```

A check on a mock that does not exist or is never called (`QCR-A003/mock`). Name the call you expect inside verify { }, or after verify(mock) with Mockito: verify { mailer.send(any()) }.

```kotlin
verify(mailer)
```

```kotlin
verify { mailer.send("ana", "receipt") }
```

Every assertion is inside a condition, a loop or a callback (`QCR-A004`). Assert without the condition, or first check that there is something to check: for example the length of the list before the loop.

```kotlin
api.items().forEach { item ->
    item.price shouldBeGreaterThan 0.0
}
```

```kotlin
val items = api.items()
items.shouldNotBeEmpty()
items.forEach { item -> item.price shouldBeGreaterThan 0.0 }
```

A fixed sleep (`QCR-W001`). Wait for a condition instead: WebDriverWait(driver, timeout).until(...) in Selenium, eventually { } in Kotest, or a suspend call that returns when the work is done. In runTest { }, delay(...) uses virtual time and does not wait. For timing failures that come and go, see qa-core-flaky.

```kotlin
driver.findElement(By.id("add-to-cart-sauce-labs-backpack")).click()
Thread.sleep(3000)
driver.findElement(By.className("shopping_cart_badge")).text shouldBe "1"
```

```kotlin
driver.findElement(By.id("add-to-cart-sauce-labs-backpack")).click()
WebDriverWait(driver, Duration.ofSeconds(10))
    .until(ExpectedConditions.textToBe(By.className("shopping_cart_badge"), "1"))
```

A long implicit wait (info) (`QCR-W001/implicit`). Keep the implicit wait at 0 or short, and wait for each condition where the test needs it.

```kotlin
driver.manage().timeouts().implicitlyWait(Duration.ofSeconds(30))
```

```kotlin
WebDriverWait(driver, Duration.ofSeconds(10))
    .until(ExpectedConditions.visibilityOfElementLocated(By.className("shopping_cart_badge")))
```

An XPath that depends on layout (`QCR-S001/xpath`). Prefer role, label or test id selectors. For Playwright suites, qa-core-heal can repair many broken locators at once.

```kotlin
driver.findElement(By.xpath("//div[2]/div[1]/div/form/input[3]")).click()
```

```kotlin
driver.findElement(By.id("login-button")).click()
```

A selector that picks by position (`QCR-S001/position`). Prefer role, label or test id selectors. For Playwright suites, qa-core-heal can repair many broken locators at once.

```kotlin
driver.findElement(By.cssSelector("ul.inventory_list > li:nth-child(3) button")).click()
```

```kotlin
driver.findElement(By.cssSelector("[data-test='add-to-cart-sauce-labs-bolt-t-shirt']")).click()
```

A generated class or id (`QCR-S001/generated`). Prefer role, label or test id selectors. For Playwright suites, qa-core-heal can repair many broken locators at once.

```kotlin
driver.findElement(By.cssSelector(".css-1x2y3z4")).click()
```

```kotlin
driver.findElement(By.cssSelector("[data-test='checkout']")).click()
```

A selector that follows the page structure through 4 or more levels (`QCR-S001/deep`). Prefer role, label or test id selectors. For Playwright suites, qa-core-heal can repair many broken locators at once.

```kotlin
driver.findElement(By.cssSelector("#root > div > div > main > section > button")).click()
```

```kotlin
driver.findElement(By.id("checkout")).click()
```

A pick by position in a list (info) (`QCR-S001/pick`). Pick the element by something it shows, such as its text, a role with a name or a test id, not by its place in a list.

```kotlin
driver.findElements(By.className("inventory_item"))[2].click()
```

```kotlin
driver.findElement(By.cssSelector("[data-test='add-to-cart-sauce-labs-bolt-t-shirt']")).click()
```

A catch block that hides a failed assertion (`QCR-E001`). Take the assertion out of the try block or runCatching { }, or throw the error again. catch (e: Exception) does not catch a failed assertion (it is an Error), but Throwable, Error and runCatching do. To go on after a failed check, use assertSoftly { } or assertAll(...).

```kotlin
runCatching {
    cart.total shouldBe 32.39
}
```

```kotlin
cart.total shouldBe 32.39
```

A focused test or suite (`QCR-F001`). Take the focus off before you commit: fit, ftest and fdescribe are it, test and describe again, and a name loses its f: prefix.

```kotlin
fit("adds an item") {
    cart.add("apple")
    cart.items shouldHaveSize 1
}
```

```kotlin
it("adds an item") {
    cart.add("apple")
    cart.items shouldHaveSize 1
}
```

A skipped test or suite, a to-do, or a fixme (`QCR-F002`). Turn the test back on, or delete it. If it has to wait, say why, with the ticket that tracks it: @Disabled("SHOP-123: the coupon service is down"), or .config(enabledIf = { ... }) for a condition.

```kotlin
@Disabled
@Test
fun `applies a coupon`() {
    assertEquals(9.0, cart.apply("SAVE10"), 0.001)
}
```

```kotlin
@Test
fun `applies a coupon`() {
    assertEquals(9.0, cart.apply("SAVE10"), 0.001)
}
```

A test with the same body as another test (`QCR-D001`). Delete the copy, or change it so that it checks another case. For the same steps with other data, write one @ParameterizedTest, or use withData in Kotest.

```kotlin
test("adds an apple") {
    cart.add("apple")
    cart.items shouldHaveSize 1
}

test("adds a pear") {
    cart.add("apple")
    cart.items shouldHaveSize 1
}
```

```kotlin
context("adds an item") {
    withData("apple", "pear") { name ->
        cart.add(name)
        cart.items shouldHaveSize 1
    }
}
```

Two tests with the same title in one file (`QCR-D001/title`). Give each test a title that says what it checks, so that a failure report points to one test.

```kotlin
test("adds an item") { ... }
test("adds an item") { ... }
```

```kotlin
test("adds an apple") { ... }
test("adds a pear") { ... }
```

A spy or stub that is never restored (`QCR-C001/spy`). Undo the static or object mock after the test: unmockkStatic(...) or unmockkAll() in an @AfterEach method or an afterTest { } hook.

```kotlin
mockkStatic(Clock::class)
every { Clock.now() } returns NOON
```

```kotlin
@AfterEach
fun undoMocks() {
    unmockkAll()
}
```

An environment variable that is never set back (`QCR-C001/env`). Clear the property, or set it back to its old value, in an @AfterEach method or an afterTest { } hook. Those also run when the test fails.

```kotlin
test("uses euros") {
    System.setProperty("shop.currency", "EUR")
    Prices.currency() shouldBe "EUR"
}
```

```kotlin
afterTest {
    System.clearProperty("shop.currency")
}

test("uses euros") {
    System.setProperty("shop.currency", "EUR")
    Prices.currency() shouldBe "EUR"
}
```

A browser, context, page or client that is never closed (`QCR-C001/handle`). Quit or close it in an @AfterEach method or an afterTest { } or afterSpec { } hook, or use it inside .use { }, so that it is closed when the test fails too.

```kotlin
@Test
fun `shows the login page`() {
    val driver = ChromeDriver()
    driver.get("https://www.saucedemo.com")
    assertEquals("Swag Labs", driver.title)
}
```

```kotlin
private lateinit var driver: WebDriver

@BeforeEach
fun start() {
    driver = ChromeDriver()
}

@AfterEach
fun stop() {
    driver.quit()
}
```

Test data that is never deleted (info) (`QCR-C001/data`). Delete what the test creates, in the test or in an after hook, so that the next run starts from the same data.

```kotlin
given().body(order).post("/orders").then().statusCode(201)
```

```kotlin
val id: String = given().body(order).post("/orders").then().statusCode(201).extract().path("id")
given().delete("/orders/$id").then().statusCode(204)
```

A group of tests with happy paths only (`QCR-N001`). Add at least one test for what must not work: bad input, a missing value, or a failure of something the code depends on.

```kotlin
test("adds an item") { ... }
test("totals the cart") { ... }
```

```kotlin
test("adds an item") { ... }
test("rejects a negative quantity") {
    shouldThrow<IllegalArgumentException> { cart.add("apple", -1) }
}
```

The code under test is mocked (`QCR-M001/subject`). Mock what the class under test depends on, not the class itself. Make the real object with its constructor, or with @InjectMockKs.

```kotlin
val prices = mockk<Prices>()
every { prices.of("apple") } returns 99
prices.of("apple") shouldBe 99
```

```kotlin
val table = mockk<PriceTable>()
every { table.lookup("apple") } returns 99
Prices(table).of("apple") shouldBe 99
```

A stubbed function is called and checked (`QCR-M001/stubbed`). Call the real code and check what it returns. Give fixed replies only to the things it depends on.

```kotlin
every { gateway.fee("4111") } returns 30
gateway.fee("4111") shouldBe 30
```

```kotlin
every { gateway.fee("4111") } returns 30
checkout.total(cart, "4111") shouldBe 1030
```

A test that checks only calls on mocks (warn) (`QCR-M001/calls-only`). Also check a result: what the code returns, what it saves, or what the user sees.

```kotlin
checkout.pay(cart, "4111")
verify { mailer.send("ana", "receipt") }
```

```kotlin
val receipt = checkout.pay(cart, "4111")
receipt.status shouldBe "paid"
verify { mailer.send("ana", "receipt") }
```

A suppression with no reason (`QCR-X002`). Say why the rule does not apply here, after two dashes. A suppression with a reason is one that a reviewer can agree or disagree with.

```kotlin
// qa-core-review-disable-next-line QCR-W001
Thread.sleep(500)
```

```kotlin
// qa-core-review-disable-next-line QCR-W001 -- the animation has no event to wait for
Thread.sleep(500)
```

## Gherkin examples

The rules that run on `.feature` files, in Gherkin. A scenario is a test, and what it checks is what the step definitions of its steps check, in JavaScript or TypeScript (Cucumber.js, playwright-bdd), Python (behave, pytest-bdd), Java (Cucumber-JVM), Ruby (Cucumber-Ruby) or C# (Reqnroll, SpecFlow). The checks are those the adapter of that language knows, helpers included. `@only` and `@focus` focus; `@skip`, `@ignore`, `@wip` and `@fixme` switch a scenario, a rule or a feature off; `@fail` is an expected failure. A scenario that uses a pending step (`return 'pending'`, `raise NotImplementedError`, `throw new PendingException()`, `pending` in Ruby, `ScenarioContext.Pending()` or `throw new PendingStepException()` in C#) is reported as skipped, with the step as the reason, and not as a scenario with no check.

Only these rules run on a feature file: `QCR-A001`, `QCR-F001`, `QCR-F002`, `QCR-D001`, `QCR-N001`, `QCR-G001`, `QCR-X001` and `QCR-X002`. The others are about code, which is in the step definition files.

Each case shows the bad version first and the better one after it.

A test with no assertion (`QCR-A001`). End the scenario with a Then step whose step definition checks the outcome, such as the page the user lands on or the text shown. A step definition that only clicks, reads a value or logs checks nothing.

```gherkin
Scenario: User logs out
  When I log in as the standard user
  And I log out
```

```gherkin
Scenario: User logs out
  When I log in as the standard user
  And I log out
  Then I see the login page
```

A focused test or suite (`QCR-F001`). Remove the @only or @focus tag before you merge, so that every scenario runs.

```gherkin
@only
Scenario: Standard user logs in
```

```gherkin
Scenario: Standard user logs in
```

A skipped test or suite, a to-do, or a fixme (`QCR-F002`). Remove the @skip, @ignore, @wip or @fixme tag, or delete the scenario. For a pending step, write the step definition. Keep switched-off scenarios in a tracked list, not in the suite.

```gherkin
@skip
Scenario: Pay with a saved card
```

```gherkin
Scenario: Pay with a saved card
```

An expected failure (info) (`QCR-F002/expected-failure`). Say which bug makes the test fail and where it is tracked, and remove the mark when the bug is fixed.

```gherkin
@fail
Scenario: Problem user sees the right images
```

```gherkin
@fail @issue-142
Scenario: Problem user sees the right images
```

A test with the same body as another test (`QCR-D001`). Delete the copy, or make it test another case. For the same steps with other data, use a Scenario Outline with Examples.

```gherkin
Scenario: Add the backpack
  When I add "Sauce Labs Backpack" to the cart
  Then the cart badge shows 1

Scenario: Add one product
  When I add "Sauce Labs Backpack" to the cart
  Then the cart badge shows 1
```

```gherkin
Scenario Outline: Add one product
  When I add "<product>" to the cart
  Then the cart badge shows 1

  Examples:
    | product               |
    | Sauce Labs Backpack   |
    | Sauce Labs Bike Light |
```

Two tests with the same title in one file (`QCR-D001/title`). Give each test a title that says what it checks, so that a failure report points to one test.

```gherkin
Scenario: Add to cart
  ...
Scenario: Add to cart
  ...
```

```gherkin
Scenario: Add one product to the cart
  ...
Scenario: Add two products to the cart
  ...
```

A group of tests with happy paths only (`QCR-N001`). Add at least one test for what must not work: bad input, a missing value, or a failure of something the code depends on.

```gherkin
Scenario: Standard user logs in
  When I log in as "standard_user"
  Then I see the products page
```

```gherkin
Scenario: Standard user logs in
  When I log in as "standard_user"
  Then I see the products page

Scenario: Locked user is rejected
  When I log in as "locked_out_user"
  Then I see the error "Sorry, this user has been locked out."
```

A suppression with no reason (`QCR-X002`). Say why the rule does not apply here, after two dashes. A suppression with a reason is one that a reviewer can agree or disagree with.

```gherkin
# qa-core-review-disable-next-line QCR-G001
Then the order is paid
```

```gherkin
# qa-core-review-disable-next-line QCR-G001 -- the payment steps are in the payments repository
Then the order is paid
```

## Postman examples

The same rules, in Postman and Newman collections. A request is a test and a folder is a suite. A check is a `pm.expect(...)` chain, a `pm.response.to...` check such as `pm.response.to.have.status(200)`, `pm.expect.fail(...)`, a throw, or an old `tests["name"] = ...` line, in the Tests or the Pre-request script of the request. A check in the test script of the collection or of a folder counts for every request below it. A `pm.test` with no check in it always passes, so it is reported as an assertion that is never finished. `pm.execution.skipRequest()` outside a condition and a request whose only checks are `pm.test.skip` are skipped tests. JSON has no comments, so a finding is switched off in the config only (see [Suppressing a finding](#suppressing-a-finding)).

A test with no assertion (`QCR-A001`). Add a Tests script to the request with a pm.test that checks the response: its status, and a value in the body. A collection or folder test script counts for every request below it.

```js
// Tests tab: empty, or
pm.environment.set("orderId", pm.response.json().id);
```

```js
pm.test("Order is created", function () {
    pm.response.to.have.status(201);
    pm.expect(pm.response.json().status).to.eql("PENDING");
});
pm.environment.set("orderId", pm.response.json().id);
```

An assertion whose result is fixed by the code itself (`QCR-A002`). Check a value that the code under test produced, against the value you expect.

```js
pm.test("Price is updated", function () {
    pm.expect(true).to.be.true;
    pm.expect(json.price).to.eql(json.price);
});
tests["Updated"] = true;
```

```js
pm.test("Price is updated", function () {
    pm.expect(pm.response.json().price).to.eql(24.99);
});
```

An assertion that is started and never finished (`QCR-A003/incomplete`). End the chain with a check, such as .eql(...), .to.have.status(...) or .to.be.true, and put at least one check in every pm.test. A pm.test that only logs always passes.

```js
pm.test("Name is updated", function () {
    pm.expect(pm.response.json().name).to.be;
});
pm.test("User has an email", function () {
    console.log(pm.response.json());
});
```

```js
pm.test("Name is updated", function () {
    pm.expect(pm.response.json().name).to.eql("Ada Lovelace");
});
pm.test("User has an email", function () {
    pm.expect(pm.response.json().email).to.match(/@/);
});
```

An assertion after a return or a throw (`QCR-A003/unreachable`). Move the check before the return or pm.expect.fail, or remove the early exit.

```js
return;
pm.response.to.have.status(200);
```

```js
pm.response.to.have.status(200);
```

A count compared with zero in a way that is always true (`QCR-A003/count`). Compare the count with the number you expect, or check that it is greater than zero.

```js
pm.expect(users.length).to.be.at.least(0);
```

```js
pm.expect(users).to.have.lengthOf(3);
```

Every assertion is inside a condition, a loop or a callback (`QCR-A004`). Check the length of the list before the loop, and check outside the if. A check in a pm.sendRequest or setTimeout callback may run after the request is reported, or not at all.

```js
pm.response.json().items.forEach((item) => {
    pm.expect(item.price).to.be.above(0);
});
```

```js
const items = pm.response.json().items;
pm.expect(items).to.have.lengthOf(3);
items.forEach((item) => pm.expect(item.price).to.be.above(0));
```

A fixed sleep (`QCR-W001`). Do not wait a fixed time in a script. Poll with postman.setNextRequest and a retry count until the state is ready, or let Newman space requests with --delay-request.

```js
setTimeout(function () {}, 3000);
```

```js
if (pm.response.json().state !== "DONE" && Number(pm.environment.get("tries")) < 10) {
    pm.environment.set("tries", Number(pm.environment.get("tries")) + 1);
    postman.setNextRequest(pm.info.requestName);
}
```

A catch block that hides a failed assertion (`QCR-E001`). Take the check out of the try block, or fail in the catch with pm.expect.fail(e.message). A catch that only logs lets the request pass.

```js
try {
    pm.response.to.have.status(404);
} catch (e) {
    console.log(e.message);
}
```

```js
pm.test("User is deleted", function () {
    pm.response.to.have.status(404);
});
```

A skipped test or suite, a to-do, or a fixme (`QCR-F002`). Remove pm.execution.skipRequest() or pm.test.skip, or skip only when a condition holds and write the reason in the condition.

```js
pm.execution.skipRequest();
```

```js
if (pm.environment.get("env") === "production") {
    pm.execution.skipRequest();
}
```

A test with the same body as another test (`QCR-D001`). Delete the copy, or make it test another case. To run one request with many inputs, use a data file with newman run -d.

```text
"name": "Search by name"
"name": "Search by name (copy)"   // same request, same Tests script
```

```text
"name": "Search by name"
"name": "Search with no hits"   // q=zzz, checks that hits is empty
```

Two tests with the same title in one file (`QCR-D001/title`). Give each test a title that says what it checks, so that a failure report points to one test.

```text
"name": "Get product"
"name": "Get product"
```

```text
"name": "Get product"
"name": "Get unknown product"
```

A group of tests with happy paths only (`QCR-N001`). Add at least one test for what must not work: bad input, a missing value, or a failure of something the code depends on.

```text
Products
  List products       pm.response.to.have.status(200);
  Get product by id   pm.response.to.have.status(200);
```

```text
Products
  List products         pm.response.to.have.status(200);
  Get unknown product   pm.response.to.have.status(404);
```

## k6 examples

The same rules, in k6 scripts (JavaScript or TypeScript that imports `k6` or a `k6/...` module). A test is a scenario function: the default function, or an exported function named by a scenario's `exec`. `setup` and `teardown` are hooks. Each named check in `check(res, { ... })` is an assertion, and so is each threshold in `options.thresholds`, on every scenario it covers: a threshold tagged with a scenario (`http_req_duration{scenario:browse}`) covers that scenario only, and a threshold on `checks` covers only the scenarios that have checks. A call to a function that holds a `check`, in the file or in a module it imports, counts too, and so does `fail()`. `sleep()` is think time, not a hard wait, so `QCR-W001` does not report it; in a `k6/browser` script, `page.waitForTimeout()` is a hard wait and is reported. Selectors are read in browser scripts only, so `QCR-S001` runs there. A failed check does not stop a k6 iteration, so k6 has no try block that hides one, and `QCR-E001` does not run. k6 has no skip or focus, mocks or snapshots, so `QCR-F001`, `QCR-F002`, `QCR-M001`, `QCR-C001` and `QCR-P001` do not run or never fire, and `QCR-N001` leaves load scenarios out: error cases belong in functional tests.

A test with no assertion (`QCR-A001`). Check each response with check(), and give the run thresholds, so that errors and slow answers fail it.

```js
export default function () {
  http.get('https://api.example.test/products');
  sleep(1);
}
```

```js
export default function () {
  const res = http.get('https://api.example.test/products');
  check(res, { 'products status is 200': (r) => r.status === 200 });
  sleep(1);
}
```

An assertion whose result is fixed by the code itself (`QCR-A002`). Make the predicate read the response: its status, its body or its timings.

```js
check(res, { 'search answered': () => true });
check(res, { 'status is 200': (r) => r.status = 200 });
```

```js
check(res, { 'search answered': (r) => r.status === 200 });
check(res, { 'has results': (r) => r.json('results').length > 0 });
```

An assertion after a return or a throw (`QCR-A003/unreachable`). Move the assertion before the return or throw, or remove the early exit.

```js
return;
check(res, { 'signed out': (r) => r.status === 204 });
```

```js
check(res, { 'signed out': (r) => r.status === 204 });
return;
```

An async assertion that is not awaited (`QCR-A003/unawaited`). k6's check() does not wait for a promise, and a promise is always truthy. Use the check() of jslib k6-utils and await it.

```js
check(page, { 'title shown': (p) => p.locator('.title').isVisible() });
```

```js
import { check } from 'https://jslib.k6.io/k6-utils/1.5.0/index.js';
await check(page.locator('.title'), { 'title shown': async (l) => await l.isVisible() });
```

A check that a locator object exists (`QCR-A003/locator`). Check what the element shows, and await it: a locator object is always there.

```js
await check(page, { 'cart has the item': (p) => p.locator('.inventory_item_name') });
```

```js
await check(page.locator('.inventory_item_name'), { 'cart has the item': async (l) => (await l.textContent()) === 'Sauce Labs Backpack' });
```

A check that a value is there, when it always is (`QCR-A003/present`). k6 gives every request a response with a status, even when the connection fails. Check the status code or the body.

```js
check(res, { 'response received': (r) => r });
check(res, { 'has a status': (r) => r.status !== undefined });
```

```js
check(res, { 'status is 200': (r) => r.status === 200 });
```

A count compared with zero in a way that is always true (`QCR-A003/count`). Compare the count with the number you expect, or check that it is greater than zero.

```js
check(res, { 'has results': (r) => r.json('results').length >= 0 });
```

```js
check(res, { 'has results': (r) => r.json('results').length > 0 });
```

Every assertion is inside a condition, a loop or a callback (`QCR-A004`). Check the response without a condition around the check. The status check fails when the request fails.

```js
if (res.status === 200) {
  check(res, { 'new token': (r) => r.json('token') !== '' });
}
```

```js
check(res, {
  'refresh is 200': (r) => r.status === 200,
  'new token': (r) => r.status === 200 && r.json('token') !== '',
});
```

A fixed sleep (`QCR-W001`). Wait for what the next step needs, such as page.waitForSelector(), locator.waitFor() or page.waitForNavigation(). sleep() between iterations is think time and is not reported.

```js
await page.waitForTimeout(2000);
```

```js
await page.locator('.inventory_list').waitFor();
```

An XPath that depends on layout (`QCR-S001/xpath`). Prefer role, label or test id selectors. For Playwright suites, qa-core-heal can repair many broken locators at once.

```js
await page.locator('//div[@class="inventory_list"]/div[3]//button').click();
```

```js
await page.locator('[data-test="add-to-cart-sauce-labs-backpack"]').click();
```

A test with the same body as another test (`QCR-D001`). Delete the copy, or point both scenarios at one function with exec and set them apart with tags.

```js
export function home() { check(http.get(BASE_URL), { 'home is 200': (r) => r.status === 200 }); }
export function homeAgain() { check(http.get(BASE_URL), { 'home is 200': (r) => r.status === 200 }); }
```

```js
scenarios: {
  home: { executor: 'constant-vus', exec: 'home', vus: 5, duration: '1m' },
  home_peak: { executor: 'constant-vus', exec: 'home', vus: 50, duration: '1m', startTime: '1m' },
}
```

A load script with no thresholds and no check on response times (`QCR-K001`). Add thresholds to the options, for the error rate and the response time the system must meet, so that a slow or failing run ends red.

```js
export const options = { vus: 50, duration: '10m' };
```

```js
export const options = {
  vus: 50,
  duration: '10m',
  thresholds: {
    http_req_failed: ['rate<0.01'],
    http_req_duration: ['p(95)<500'],
  },
};
```

A suppression with no reason (`QCR-X002`). Say why the rule does not apply here, after two dashes. A suppression with a reason is one that a reviewer can agree or disagree with.

```js
// qa-core-review-disable-next-line QCR-K001
export default function () {
```

```js
// qa-core-review-disable-next-line QCR-K001 -- thresholds come from config/thresholds.json with --config
export default function () {
```

## JMeter examples

The same rules, in JMeter test plans (`.jmx`), read with a small XML reader. A test is a thread group: `ThreadGroup`, and the Concurrency, Ultimate and Arrivals thread groups of the plugins. setUp and tearDown thread groups are hooks. A thread group with `enabled="false"` is a skipped test (`QCR-F002`), with its Comments field as the reason. The assertions of a thread group are the enabled ones below it, and the ones at the top of the plan, which apply to every thread group: Response, JSON, JMESPath, Duration, Size, XPath, XPath2, MD5 and the JSON assertion of the old plugins, and a JSR223 or BeanShell assertion that can mark a failure. An element that is disabled, and all that is below it, does not run, so a disabled assertion checks nothing. An assertion under an If, While, ForEach, Switch, Random, Throughput or Interleave controller is conditional (`QCR-A004`), and one after a Flow Control Action that stops the thread or the loop is never reached. Timers and a Flow Control Action that pauses are think time, so `QCR-W001` never reports them. An AutoStop listener with an error rate or a response time is a run-level limit, like a k6 threshold. A CSV Data Set makes the thread groups it feeds data-driven, so `QCR-D001` does not compare them. JMeter drops XML comments when it saves a plan, so there are no suppression comments: suppress in the config.

A test with no assertion (`QCR-A001`). Add a Response Assertion on the status code, and a JSON or Response Assertion on the body, under the sampler or the thread group. A disabled assertion checks nothing.

```xml
<HTTPSamplerProxy guiclass="HttpTestSampleGui" testclass="HTTPSamplerProxy" testname="GET /products">
  <stringProp name="HTTPSampler.path">/products</stringProp>
</HTTPSamplerProxy>
<hashTree/>
```

```xml
<HTTPSamplerProxy guiclass="HttpTestSampleGui" testclass="HTTPSamplerProxy" testname="GET /products">
  <stringProp name="HTTPSampler.path">/products</stringProp>
</HTTPSamplerProxy>
<hashTree>
  <ResponseAssertion guiclass="AssertionGui" testclass="ResponseAssertion" testname="Status is 200">
    <collectionProp name="Asserion.test_strings">
      <stringProp name="49586">200</stringProp>
    </collectionProp>
    <stringProp name="Assertion.test_field">Assertion.response_code</stringProp>
    <intProp name="Assertion.test_type">8</intProp>
  </ResponseAssertion>
  <hashTree/>
</hashTree>
```

An assertion that is started and never finished (`QCR-A003/incomplete`). Give the Response Assertion a pattern, and make a JSR223 or BeanShell assertion mark the failure: AssertionResult.setFailure(true) in JSR223, Failure = true in BeanShell.

```xml
<JSR223Assertion guiclass="TestBeanGUI" testclass="JSR223Assertion" testname="Log the capture">
  <stringProp name="script">log.info('capture answered ' + prev.getResponseCode())</stringProp>
</JSR223Assertion>
```

```xml
<JSR223Assertion guiclass="TestBeanGUI" testclass="JSR223Assertion" testname="Capture is 201">
  <stringProp name="script">if (prev.getResponseCode() != '201') {
    AssertionResult.setFailure(true)
    AssertionResult.setFailureMessage('capture answered ' + prev.getResponseCode())
}</stringProp>
</JSR223Assertion>
```

An assertion after a return or a throw (`QCR-A003/unreachable`). Move the check before the Flow Control Action that stops the thread, or put the action under an If Controller.

```xml
<TestAction guiclass="TestActionGui" testclass="TestAction" testname="Stop this thread">
  <intProp name="ActionProcessor.action">0</intProp>
</TestAction>
<hashTree/>
<HTTPSamplerProxy guiclass="HttpTestSampleGui" testclass="HTTPSamplerProxy" testname="GET /orders/{id}">
```

```xml
<HTTPSamplerProxy guiclass="HttpTestSampleGui" testclass="HTTPSamplerProxy" testname="GET /orders/{id}">
...
<TestAction guiclass="TestActionGui" testclass="TestAction" testname="Stop this thread">
  <intProp name="ActionProcessor.action">0</intProp>
</TestAction>
```

A count compared with zero in a way that is always true (`QCR-A003/count`). A size is never below zero. Compare it with a size the body must have, such as greater than 100 bytes.

```xml
<stringProp name="SizeAssertion.size">0</stringProp>
<intProp name="SizeAssertion.operator">5</intProp>
```

```xml
<stringProp name="SizeAssertion.size">100</stringProp>
<intProp name="SizeAssertion.operator">3</intProp>
```

Every assertion is inside a condition, a loop or a callback (`QCR-A004`). Put an assertion where it always runs: under the sampler before the If, While or ForEach Controller, or under the thread group.

```xml
<IfController guiclass="IfControllerPanel" testclass="IfController" testname="Only on the report run">
  <stringProp name="IfController.condition">${__P(report,false)}</stringProp>
</IfController>
```

```xml
<HTTPSamplerProxy guiclass="HttpTestSampleGui" testclass="HTTPSamplerProxy" testname="GET /warehouses/report">
  <stringProp name="HTTPSampler.path">/warehouses/report</stringProp>
</HTTPSamplerProxy>
```

A skipped test or suite, a to-do, or a fixme (`QCR-F002`). Enable the thread group again, or delete it. If it must stay off for a while, say why in its Comments field.

```xml
<ThreadGroup guiclass="ThreadGroupGui" testclass="ThreadGroup" testname="Monthly report" enabled="false">
```

```xml
<ThreadGroup guiclass="ThreadGroupGui" testclass="ThreadGroup" testname="Monthly report">
```

A test with the same body as another test (`QCR-D001`). Delete the copy, or keep one thread group and change its number of threads. Two groups with the same samplers and settings measure the same thing twice.

```xml
<ThreadGroup guiclass="ThreadGroupGui" testclass="ThreadGroup" testname="Browse catalog">
<ThreadGroup guiclass="ThreadGroupGui" testclass="ThreadGroup" testname="Browse catalog - copy">
```

```xml
<ThreadGroup guiclass="ThreadGroupGui" testclass="ThreadGroup" testname="Browse catalog">
  <intProp name="ThreadGroup.num_threads">50</intProp>
```

A load script with no thresholds and no check on response times (`QCR-K001`). Add a Duration Assertion with the response time the system must meet, or an AutoStop listener with an error rate, so that a slow or failing run fails.

```xml
<ThreadGroup guiclass="ThreadGroupGui" testclass="ThreadGroup" testname="Log in">
  <intProp name="ThreadGroup.num_threads">200</intProp>
</ThreadGroup>
```

```xml
<DurationAssertion guiclass="DurationAssertionGui" testclass="DurationAssertion" testname="Login under 800 ms">
  <stringProp name="DurationAssertion.duration">800</stringProp>
</DurationAssertion>
```
