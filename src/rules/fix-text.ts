// The fix and the examples of each rule, per language (SPEC.md Section 10.0), so that a finding
// in a TypeScript file suggests TypeScript and one in a Python file suggests Python. A key is a
// rule id, or a rule id and a sub-case. The JS/TS texts are in the first table, then one table
// each for Python, Java, Robot Framework, Go, Ruby, C#, PHP, Kotlin, Gherkin and Postman, one for k6 scripts, which are
// JavaScript with idioms of their own, and one for JMeter test plans. A file in any other language gets the general fix and no example.
import type { FrameworkId, LanguageId } from '../model/types.js';

type Family = 'js' | 'python' | 'java' | 'robot' | 'go' | 'ruby' | 'csharp' | 'php' | 'kotlin' | 'gherkin' | 'postman' | 'k6' | 'jmeter';
const FAMILY: Partial<Record<LanguageId, Family>> = { javascript: 'js', typescript: 'js', python: 'python', java: 'java', robot: 'robot', go: 'go', ruby: 'ruby', csharp: 'csharp', php: 'php', kotlin: 'kotlin', gherkin: 'gherkin', postman: 'postman', jmeter: 'jmeter' };
/** A language, or a file: the runner of a file picks texts that differ from those of its language (k6 is JavaScript). */
type Where = LanguageId | { language: LanguageId; runner: FrameworkId };
const RUNNER_FAMILY: Partial<Record<FrameworkId, Family>> = { k6: 'k6' };
const familyOf = (where: Where): Family => (typeof where === 'string' ? FAMILY[where] : RUNNER_FAMILY[where.runner] ?? FAMILY[where.language]) ?? ('none' as Family);

interface Example { bad: string; good: string }
interface Entry {
  /** What the sub-case is, for `explain` and the docs. */
  title: string;
  /** The fix in words that fit any language. */
  fix: string;
  /** The fix in the words of one language, where the general one names things that language does not have. */
  fixes?: Partial<Record<Family, string>>;
  examples: Partial<Record<Family, Example>>;
}

const SELECTOR_FIX = 'Prefer role, label or test id selectors. For Playwright suites, qa-core-heal can repair many broken locators at once.';

const BASE: Readonly<Record<string, Entry>> = {
  'QCR-A001': {
    title: 'A test with no assertion',
    fix: 'Add an assertion that checks the value the code returns or the state it changes, for example a return value, a field, a response body or a visible element.',
    examples: { js: {
      bad: "test('user can log in', async ({ page }) => {\n  await page.goto('https://www.saucedemo.com');\n  await page.getByRole('button', { name: 'Login' }).click();\n});",
      good: "test('user can log in', async ({ page }) => {\n  await page.goto('https://www.saucedemo.com');\n  await page.getByRole('button', { name: 'Login' }).click();\n  await expect(page).toHaveURL(/inventory\\.html/);\n});",
    } },
  },
  'QCR-A002': {
    title: 'An assertion whose result is fixed by the code itself',
    fix: 'Check a value that the code under test produced, against the value you expect.',
    examples: { js: { bad: 'expect(true).toBe(true);\nexpect(cart.total()).toBe(cart.total());', good: 'expect(cart.items).toContainEqual(item);\nexpect(cart.total()).toBe(29.99);' } },
  },
  'QCR-A003/incomplete': {
    title: 'An assertion that is started and never finished',
    fix: 'Finish the assertion by calling a matcher.',
    examples: { js: { bad: "expect(page.getByText('Products'));\nexpect(total).toBeTruthy;", good: "await expect(page.getByText('Products')).toBeVisible();\nexpect(total).toBeTruthy();" } },
  },
  'QCR-A003/unreachable': {
    title: 'An assertion after a return or a throw',
    fix: 'Move the assertion before the return or throw, or remove the early exit.',
    examples: { js: { bad: 'return;\nexpect(cart.items).toHaveLength(1);', good: 'expect(cart.items).toHaveLength(1);\nreturn;' } },
  },
  'QCR-A003/unawaited': {
    title: 'An async assertion that is not awaited',
    fix: 'Put await before the assertion, or return it from the test.',
    examples: { js: {
      bad: "expect(page.getByRole('button', { name: 'Checkout' })).toBeVisible();\nexpect(loadCart('c-1')).resolves.toHaveProperty('items');",
      good: "await expect(page.getByRole('button', { name: 'Checkout' })).toBeVisible();\nawait expect(loadCart('c-1')).resolves.toHaveProperty('items');",
    } },
  },
  'QCR-A003/locator': {
    title: 'A check that a locator object exists',
    fix: 'Check what the element shows or does, for example that it is visible or has the right text.',
    examples: { js: { bad: "expect(page.locator('#checkout')).toBeTruthy();", good: "await expect(page.locator('#checkout')).toBeVisible();" } },
  },
  'QCR-A003/present': {
    title: 'A check that a value is there, when it always is',
    fix: 'Check what the value holds, such as the status code or a field of the body.',
    examples: {},
  },
  'QCR-A003/count': {
    title: 'A count compared with zero in a way that is always true',
    fix: 'Compare the count with the number you expect, or check that it is greater than zero.',
    examples: { js: { bad: 'expect(await rows.count()).toBeGreaterThanOrEqual(0);', good: 'await expect(rows).toHaveCount(3);' } },
  },
  'QCR-A003/collection': {
    title: 'A list or object literal checked for being truthy',
    fix: 'Check the value itself. A list or an object that is written out is always truthy.',
    examples: { js: { bad: 'expect([cart.total(), 42]).toBeTruthy();', good: 'expect(cart.total()).toBe(42);' } },
  },
  'QCR-A003/mock': {
    title: 'A check on a mock that does not exist or is never called',
    fix: 'Use a real assertion method of the mock, and call it.',
    examples: { js: { bad: 'expect(mailer.send).toHaveBeenCalled;', good: 'expect(mailer.send).toHaveBeenCalled();' } },
  },
  'QCR-A003/soft': {
    title: 'A soft assertion that is never reported',
    fix: 'Ask the object that collects the soft assertions for its failures at the end of the test, or let the test framework make and report it.',
    examples: {},
  },
  'QCR-A003/second-value': {
    title: 'A truth check that is given a second value',
    fix: 'Compare the two values with an equality assertion.',
    examples: {},
  },
  'QCR-A004': {
    title: 'Every assertion is inside a condition, a loop or a callback',
    fix: 'Assert without the condition, or first check that there is something to check: for example the length of the list before the loop.',
    examples: { js: {
      bad: "const error = page.getByTestId('error');\nif (await error.isVisible()) {\n  await expect(error).toContainText('locked out');\n}",
      good: "await expect(page.getByTestId('error')).toContainText('locked out');",
    } },
  },
  'QCR-W001': {
    title: 'A fixed sleep',
    fix: 'Wait for a condition instead: a web-first assertion, an explicit wait (WebDriverWait, waitForResponse) or a polling helper. For timing failures that come and go, see qa-core-flaky.',
    examples: { js: {
      bad: "await page.getByRole('button', { name: 'Add to cart' }).click();\nawait page.waitForTimeout(3000);\nawait expect(page.getByTestId('shopping-cart-badge')).toHaveText('1');",
      good: "await page.getByRole('button', { name: 'Add to cart' }).click();\nawait expect(page.getByTestId('shopping-cart-badge')).toHaveText('1');",
    } },
  },
  'QCR-W001/implicit': {
    title: 'A long implicit wait (info)',
    fix: 'Keep the implicit wait at 0 or short, and wait for each condition where the test needs it.',
    examples: { js: {
      bad: 'await browser.setTimeout({ implicit: 10000 });',
      good: "await $('[data-test=\"shopping-cart-badge\"]').waitForDisplayed({ timeout: 10000 });",
    } },
  },
  'QCR-S001/xpath': {
    title: 'An XPath that depends on layout',
    fix: SELECTOR_FIX,
    examples: { js: {
      bad: "await page.locator('//div[3]/div[2]/button[2]').click();",
      good: "await page.getByRole('button', { name: 'Add to cart' }).click();",
    } },
  },
  'QCR-S001/position': {
    title: 'A selector that picks by position',
    fix: SELECTOR_FIX,
    examples: { js: {
      bad: "cy.get('.inventory_list > div:nth-child(2) button').click();",
      good: "cy.get('[data-test=\"add-to-cart-sauce-labs-backpack\"]').click();",
    } },
  },
  'QCR-S001/generated': {
    title: 'A generated class or id',
    fix: SELECTOR_FIX,
    examples: { js: { bad: "await page.locator('.css-1q2w3e4').click();", good: "await page.getByTestId('checkout').click();" } },
  },
  'QCR-S001/deep': {
    title: 'A selector that follows the page structure through 4 or more levels',
    fix: SELECTOR_FIX,
    examples: { js: {
      bad: "await page.locator('#root > div > main > section > button').click();",
      good: "await page.getByRole('button', { name: 'Checkout' }).click();",
    } },
  },
  'QCR-S001/pick': {
    title: 'A pick by position in a list (info)',
    fix: 'Pick the element by something it shows, such as its text, a role with a name or a test id, not by its place in a list.',
    examples: { js: {
      bad: "await page.locator('.inventory_item').nth(2).click();",
      good: "await page.locator('.inventory_item').filter({ hasText: 'Sauce Labs Backpack' }).click();",
    } },
  },
  'QCR-E001': {
    title: 'A catch block that hides a failed assertion',
    fix: 'Take the assertion out of the try block, or throw the error again in the handler. To go on after a failed check, use a soft assertion.',
    examples: { js: {
      bad: "try {\n  await expect(page.getByTestId('total')).toHaveText('$32.39');\n} catch (e) {\n  console.log('total did not match', e);\n}",
      good: "await expect(page.getByTestId('total')).toHaveText('$32.39');",
    } },
  },
  'QCR-E001/promise': {
    title: 'A .catch() handler that hides a failed assertion',
    fix: 'Remove the .catch() from the assertion, so that a failed check fails the test. To go on after a failed check, use a soft assertion.',
    examples: { js: {
      bad: "await expect(page.getByTestId('promo-banner')).toBeVisible().catch(() => {});",
      good: "await expect(page.getByTestId('promo-banner')).toBeVisible();",
    } },
  },
  'QCR-F001': {
    title: 'A focused test or suite',
    fix: 'Remove the focus before you commit. To stop it from coming back, let CI refuse focused tests (Playwright forbidOnly, Mocha --forbid-only).',
    examples: { js: {
      bad: "test.only('adds item to cart', async ({ page }) => {\n  // ...\n});",
      good: "test('adds item to cart', async ({ page }) => {\n  // ...\n});",
    } },
  },
  'QCR-F002': {
    title: 'A skipped test or suite, a to-do, or a fixme',
    fix: 'Turn the test back on, or delete it. If it has to wait, skip it on a condition and say why, with the ticket that tracks it.',
    examples: { js: {
      bad: "it.skip('rejects an empty password', () => {\n  // ...\n});",
      good: "test('uploads a file', async ({ page }) => {\n  test.skip(process.platform === 'win32', 'File picker is not supported on Windows CI');\n  // ...\n});",
    } },
  },
  'QCR-F002/expected-failure': {
    title: 'An expected failure (info)',
    fix: 'Say which bug makes the test fail and where it is tracked, and remove the mark when the bug is fixed.',
    examples: { js: {
      bad: "test.fail('rounds the tax up', async ({ page }) => {\n  // ...\n});",
      good: "// Fails until SHOP-142 is fixed: the tax is rounded down.\ntest.fail('rounds the tax up', async ({ page }) => {\n  // ...\n});",
    } },
  },
  'QCR-D001': {
    title: 'A test with the same body as another test',
    fix: 'Delete the copy, or change it so that it checks another case. For the same steps with other data, write one parameterized test.',
    examples: { js: {
      bad: "test('login works', async ({ page }) => {\n  await login(page, 'standard_user');\n  await expect(page).toHaveURL(/inventory/);\n});\n\ntest('login works for standard user', async ({ page }) => {\n  await login(page, 'standard_user');\n  await expect(page).toHaveURL(/inventory/);\n});",
      good: "for (const user of ['standard_user', 'performance_glitch_user']) {\n  test(`login works for ${user}`, async ({ page }) => {\n    await login(page, user);\n    await expect(page).toHaveURL(/inventory/);\n  });\n}",
    } },
  },
  'QCR-D001/title': {
    title: 'Two tests with the same title in one file',
    fix: 'Give each test a title that says what it checks, so that a failure report points to one test.',
    examples: { js: {
      bad: "it('adds an item', () => {\n  expect(new Cart().add('backpack').items).toHaveLength(1);\n});\n\nit('adds an item', () => {\n  expect(new Cart().add('backpack').add('onesie').total).toBe(37.98);\n});",
      good: "it('adds an item', () => {\n  expect(new Cart().add('backpack').items).toHaveLength(1);\n});\n\nit('adds the prices of two items', () => {\n  expect(new Cart().add('backpack').add('onesie').total).toBe(37.98);\n});",
    } },
  },
  'QCR-P001': {
    title: 'A test with only snapshot assertions',
    fix: 'Add assertions on the values that matter, so that the test says what must be true. Keep the snapshot next to them if it helps.',
    examples: { js: {
      bad: "it('renders the cart', () => {\n  const html = renderCart([{ name: 'Backpack', price: 29.99 }]);\n  expect(html).toMatchSnapshot();\n});",
      good: "it('renders the cart', () => {\n  const html = renderCart([{ name: 'Backpack', price: 29.99 }]);\n  expect(html).toContain('Backpack');\n  expect(html).toContain('$29.99');\n  expect(html).toMatchSnapshot();\n});",
    } },
  },
  'QCR-P001/inline': {
    title: 'An inline snapshot recorded empty',
    fix: 'Run the test once, read what the runner writes into the snapshot, and commit it only when it is right.',
    examples: { js: {
      bad: "it('formats the receipt', () => {\n  const receipt = formatReceipt({ items: ['backpack'], tax: 2.4 });\n  expect(receipt.total).toBe('$32.39');\n  expect(receipt.lines).toMatchInlineSnapshot();\n});",
      good: "it('formats the receipt', () => {\n  const receipt = formatReceipt({ items: ['backpack'], tax: 2.4 });\n  expect(receipt.total).toBe('$32.39');\n  expect(receipt.lines).toMatchInlineSnapshot(`\"Backpack $29.99, Tax $2.40\"`);\n});",
    } },
  },
  'QCR-P001/visual': {
    title: 'A test with only visual checks (info)',
    fix: 'Look at each new baseline image before you commit it. One assertion on what the page must show makes a failure easier to read.',
    examples: { js: {
      bad: "test('shows the cart', async ({ page }) => {\n  await page.goto('https://www.saucedemo.com/cart.html');\n  await expect(page).toHaveScreenshot('cart.png');\n});",
      good: "test('shows the cart', async ({ page }) => {\n  await page.goto('https://www.saucedemo.com/cart.html');\n  await expect(page.getByTestId('cart-list')).toBeVisible();\n  await expect(page).toHaveScreenshot('cart.png');\n});",
    } },
  },
  'QCR-C001/timers': {
    title: 'Fake timers that are never switched back',
    fix: 'Switch back to real timers in an afterEach hook. A hook also runs when the test fails; a line at the end of the test does not.',
    examples: { js: {
      bad: "it('uses the fixed date', () => {\n  vi.useFakeTimers();\n  vi.setSystemTime(new Date('2026-01-01'));\n  expect(formatToday()).toBe('Jan 1, 2026');\n});",
      good: "afterEach(() => {\n  vi.useRealTimers();\n});\n\nit('uses the fixed date', () => {\n  vi.useFakeTimers();\n  vi.setSystemTime(new Date('2026-01-01'));\n  expect(formatToday()).toBe('Jan 1, 2026');\n});",
    } },
  },
  'QCR-C001/spy': {
    title: 'A spy or stub that is never restored',
    fix: 'Restore every spy in an afterEach hook. If the runner config already does it (restoreMocks), set restoreMocksConfigured for this rule.',
    examples: { js: {
      bad: "it('logs the order', () => {\n  const log = jest.spyOn(console, 'log').mockImplementation(() => {});\n  placeOrder({ id: 7 });\n  expect(log).toHaveBeenCalledWith('order 7 placed');\n});",
      good: "afterEach(() => {\n  jest.restoreAllMocks();\n});\n\nit('logs the order', () => {\n  const log = jest.spyOn(console, 'log').mockImplementation(() => {});\n  placeOrder({ id: 7 });\n  expect(log).toHaveBeenCalledWith('order 7 placed');\n});",
    } },
  },
  'QCR-C001/env': {
    title: 'An environment variable that is never set back',
    fix: 'Set the variable back in an afterEach hook, or use the stub helper of the runner and undo it there.',
    examples: { js: {
      bad: "it('uses the staging API', () => {\n  process.env.API_URL = 'https://api.example.test';\n  expect(apiUrl()).toBe('https://api.example.test');\n});",
      good: "const original = process.env.API_URL;\n\nafterEach(() => {\n  process.env.API_URL = original;\n});\n\nit('uses the staging API', () => {\n  process.env.API_URL = 'https://api.example.test';\n  expect(apiUrl()).toBe('https://api.example.test');\n});",
    } },
  },
  'QCR-C001/global': {
    title: 'A global that is never put back',
    fix: 'Put the global back in an afterEach hook, or use the stub helper of the runner and undo it there.',
    examples: { js: {
      bad: "it('loads the rates', async () => {\n  vi.stubGlobal('fetch', vi.fn(async () => new Response('{\"EUR\":0.92}')));\n  expect(await loadRates()).toEqual({ EUR: 0.92 });\n});",
      good: "afterEach(() => {\n  vi.unstubAllGlobals();\n});\n\nit('loads the rates', async () => {\n  vi.stubGlobal('fetch', vi.fn(async () => new Response('{\"EUR\":0.92}')));\n  expect(await loadRates()).toEqual({ EUR: 0.92 });\n});",
    } },
  },
  'QCR-C001/handle': {
    title: 'A browser, context, page or client that is never closed',
    fix: 'Close it in an after hook, or let the test runner make it for you: a fixture is closed by the runner.',
    examples: { js: {
      bad: "test('opens the shop', async () => {\n  const browser = await chromium.launch();\n  const page = await browser.newPage();\n  await page.goto('https://www.saucedemo.com');\n  await expect(page).toHaveTitle('Swag Labs');\n});",
      good: "test('opens the shop', async ({ page }) => {\n  await page.goto('https://www.saucedemo.com');\n  await expect(page).toHaveTitle('Swag Labs');\n});",
    } },
  },
  'QCR-C001/data': {
    title: 'Test data that is never deleted (info)',
    fix: 'Delete what the test creates, in the test or in an after hook, so that the next run starts from the same data.',
    examples: { js: {
      bad: "test('creates an order', async ({ request }) => {\n  const response = await request.post('https://api.example.test/orders', { data: { item: 'backpack' } });\n  expect(response.status()).toBe(201);\n});",
      good: "test('creates an order', async ({ request }) => {\n  const response = await request.post('https://api.example.test/orders', { data: { item: 'backpack' } });\n  expect(response.status()).toBe(201);\n  const { id } = await response.json();\n  await request.delete(`https://api.example.test/orders/${id}`);\n});",
    } },
  },
  'QCR-N001': {
    title: 'A group of tests with happy paths only',
    fix: 'Add at least one test for what must not work: bad input, a missing value, or a failure of something the code depends on.',
    examples: { js: {
      bad: "describe('applyDiscount', () => {\n  it('applies 10% off', () => {\n    expect(applyDiscount(100, 'SAVE10')).toBe(90);\n  });\n  it('applies 20% off', () => {\n    expect(applyDiscount(100, 'SAVE20')).toBe(80);\n  });\n});",
      good: "describe('applyDiscount', () => {\n  it('applies 10% off', () => {\n    expect(applyDiscount(100, 'SAVE10')).toBe(90);\n  });\n  it('rejects an unknown code', () => {\n    expect(() => applyDiscount(100, 'NOPE')).toThrow('Invalid code');\n  });\n});",
    } },
  },
  'QCR-M001/subject': {
    title: 'The code under test is mocked',
    fix: 'Mock what the code under test depends on, not the code under test itself.',
    examples: { js: {
      bad: "import { getTotal } from './cart';\n\nvi.mock('./cart', () => ({ getTotal: vi.fn(() => 42) }));\n\nit('returns the total', () => {\n  expect(getTotal([{ price: 40 }, { price: 2 }])).toBe(42);\n});",
      good: "import { getTotal } from './cart';\n\nvi.mock('./tax', () => ({ taxRate: () => 0 }));\n\nit('returns the total', () => {\n  expect(getTotal([{ price: 40 }, { price: 2 }])).toBe(42);\n});",
    } },
  },
  'QCR-M001/stubbed': {
    title: 'A stubbed function is called and checked',
    fix: 'Call the real function and check what it returns. Give fixed replies only to the things it depends on.',
    examples: { js: {
      bad: "it('loads the user', async () => {\n  const getUser = vi.fn().mockResolvedValue({ id: 7, name: 'Sam' });\n  expect(await getUser(7)).toEqual({ id: 7, name: 'Sam' });\n});",
      good: "it('loads the user', async () => {\n  const http = { get: vi.fn().mockResolvedValue({ id: 7, name: 'Sam' }) };\n  expect(await new UserService(http).getUser(7)).toEqual({ id: 7, name: 'Sam' });\n});",
    } },
  },
  'QCR-M001/calls-only': {
    title: 'A test that checks only calls on mocks (warn)',
    fix: 'Also check a result: what the code returns, what it saves, or what the user sees.',
    examples: { js: {
      bad: "it('places the order', async () => {\n  await placeOrder(cart);\n  expect(mailer.send).toHaveBeenCalledTimes(1);\n});",
      good: "it('places the order', async () => {\n  const order = await placeOrder(cart);\n  expect(order.status).toBe('placed');\n  expect(mailer.send).toHaveBeenCalledTimes(1);\n});",
    } },
  },
  'QCR-M001/everything': {
    title: 'Every import of the file is mocked (warn)',
    fix: 'Keep the module under test real. Mock only what is slow, random or outside your control.',
    examples: { js: {
      bad: "import { placeOrder } from '../src/orders';\nimport { charge } from '../src/payments';\n\njest.mock('../src/orders');\njest.mock('../src/payments');",
      good: "import { placeOrder } from '../src/orders';\nimport { charge } from '../src/payments';\n\njest.mock('../src/payments');",
    } },
  },
  'QCR-M001/network': {
    title: 'Every network request is faked (warn)',
    fix: 'Fake only the requests this test is about, and let the others go to the real server or to a test server.',
    examples: { js: {
      bad: "await page.route('**/*', (route) => route.fulfill({ json: { items: [] } }));\nawait page.goto('https://www.saucedemo.com/cart.html');\nawait expect(page.getByTestId('cart-list')).toBeVisible();",
      good: "await page.route('**/api/cart', (route) => route.fulfill({ json: { items: [] } }));\nawait page.goto('https://www.saucedemo.com/cart.html');\nawait expect(page.getByTestId('cart-list')).toBeVisible();",
    } },
  },
  'QCR-G001': {
    title: 'A Gherkin step with no step definition',
    fix: 'Write a step definition for this step, or change the step text to match one that exists. Look for a typo, a changed word, or a parameter type that does not fit, such as {int} for a value in quotes.',
    examples: {},
  },
  'QCR-K001': {
    title: 'A load script with no thresholds and no check on response times',
    fix: 'Add thresholds to the options, for the error rate and the response time the system must meet, so that a slow or failing run ends red.',
    examples: {},
  },
  'QCR-X002': {
    title: 'A suppression with no reason',
    fix: 'Say why the rule does not apply here, after two dashes. A suppression with a reason is one that a reviewer can agree or disagree with.',
    examples: { js: {
      bad: '// qa-core-review-disable-next-line QCR-W001\nawait page.waitForTimeout(500);',
      good: '// qa-core-review-disable-next-line QCR-W001 -- the animation has no event to wait for\nawait page.waitForTimeout(500);',
    } },
  },
};

/** The Python texts: an example for each case that a Python file can have, and the fix where Python says it in other words. */
const PYTHON: Readonly<Record<string, Partial<Example> & { fix?: string }>> = {
  'QCR-A001': {
    bad: 'def test_user_can_log_in(driver):\n    driver.get("https://www.saucedemo.com")\n    driver.find_element(By.ID, "login-button").click()',
    good: 'def test_user_can_log_in(driver):\n    driver.get("https://www.saucedemo.com")\n    driver.find_element(By.ID, "login-button").click()\n    assert driver.find_element(By.CLASS_NAME, "title").text == "Products"',
  },
  'QCR-A002': {
    bad: 'assert True\nassert cart.total() == cart.total()',
    good: 'assert item in cart.items\nassert cart.total() == 29.99',
  },
  'QCR-A003/incomplete': {
    fix: 'Finish the assertion by calling a matcher, for example to_be_visible() or to_have_text(...).',
    bad: 'expect(page.get_by_text("Products"))',
    good: 'expect(page.get_by_text("Products")).to_be_visible()',
  },
  'QCR-A003/unreachable': {
    fix: 'Move the assertion before the return or raise, or remove the early exit.',
    bad: 'return\nassert len(cart.items) == 1',
    good: 'assert len(cart.items) == 1\nreturn',
  },
  'QCR-A003/unawaited': {
    fix: 'Put await before the assertion. In the async API of Playwright every expect(...) check has to be awaited.',
    bad: 'async def test_checkout_is_shown(page):\n    expect(page.get_by_role("button", name="Checkout")).to_be_visible()',
    good: 'async def test_checkout_is_shown(page):\n    await expect(page.get_by_role("button", name="Checkout")).to_be_visible()',
  },
  'QCR-A003/locator': {
    bad: 'assert page.locator("#checkout")',
    good: 'expect(page.locator("#checkout")).to_be_visible()',
  },
  'QCR-A003/count': {
    bad: 'assert len(rows) >= 0',
    good: 'assert len(rows) == 3',
  },
  'QCR-A003/collection': {
    fix: 'Check the value itself. A tuple or a list that is written out with items is always true, so assert (value, "message") never fails.',
    bad: 'assert (cart.total(), 42)',
    good: 'assert cart.total() == 42',
  },
  'QCR-A003/mock': {
    fix: 'Use a real assertion method of the mock, and call it: assert_called_once_with(...), not called_once_with(...). A mock accepts any other name and returns a new mock.',
    bad: 'payment.called_once_with(42)\nmailer.send.assert_called_once',
    good: 'payment.assert_called_once_with(42)\nmailer.send.assert_called_once()',
  },
  'QCR-A003/second-value': {
    fix: 'Use assertEqual to compare the two values. assertTrue checks only the first one and takes the second as the failure message.',
    bad: 'self.assertTrue(cart.total(), 29.99)',
    good: 'self.assertEqual(cart.total(), 29.99)',
  },
  'QCR-A004': {
    bad: 'for item in api.get("/items").json():\n    assert item["price"] > 0',
    good: 'items = api.get("/items").json()\nassert len(items) > 0\nfor item in items:\n    assert item["price"] > 0',
  },
  'QCR-W001': {
    fix: 'Wait for a condition instead: WebDriverWait(driver, 10).until(...) in Selenium, an expect(...) assertion in Playwright, or a polling helper. For timing failures that come and go, see qa-core-flaky.',
    bad: 'driver.find_element(By.ID, "add-to-cart-sauce-labs-backpack").click()\ntime.sleep(3)\nassert driver.find_element(By.CLASS_NAME, "shopping_cart_badge").text == "1"',
    good: 'driver.find_element(By.ID, "add-to-cart-sauce-labs-backpack").click()\nWebDriverWait(driver, 10).until(EC.text_to_be_present_in_element((By.CLASS_NAME, "shopping_cart_badge"), "1"))',
  },
  'QCR-W001/implicit': {
    bad: 'driver.implicitly_wait(10)',
    good: 'WebDriverWait(driver, 10).until(EC.visibility_of_element_located((By.CLASS_NAME, "shopping_cart_badge")))',
  },
  'QCR-S001/xpath': {
    bad: 'driver.find_element(By.XPATH, "/html/body/div[1]/div/div[2]/button[3]").click()',
    good: 'driver.find_element(By.CSS_SELECTOR, "[data-test=\'add-to-cart-sauce-labs-backpack\']").click()',
  },
  'QCR-S001/position': {
    bad: 'page.locator(".inventory_list > div:nth-child(2) button").click()',
    good: 'page.locator("[data-test=\'add-to-cart-sauce-labs-backpack\']").click()',
  },
  'QCR-S001/generated': {
    bad: 'page.locator(".css-1q2w3e4").click()',
    good: 'page.get_by_test_id("checkout").click()',
  },
  'QCR-S001/deep': {
    bad: 'page.locator("#root > div > main > section > button").click()',
    good: 'page.get_by_role("button", name="Checkout").click()',
  },
  'QCR-S001/pick': {
    bad: 'page.locator(".inventory_item").nth(2).click()',
    good: 'page.locator(".inventory_item").filter(has_text="Sauce Labs Backpack").click()',
  },
  'QCR-E001': {
    fix: 'Take the assertion out of the try block, or raise the error again in the except block. To go on after a failed check, use a soft assertion (pytest-check).',
    bad: 'try:\n    expect(page.get_by_test_id("total")).to_have_text("$32.39")\nexcept Exception as error:\n    print("total did not match", error)',
    good: 'expect(page.get_by_test_id("total")).to_have_text("$32.39")',
  },
  'QCR-F002': {
    fix: 'Turn the test back on, or delete it. If it has to wait, use skipif with a condition and a reason that names the ticket.',
    bad: '@pytest.mark.skip\ndef test_rejects_empty_password(page):\n    ...',
    good: '@pytest.mark.skipif(sys.platform == "win32", reason="File picker is not supported on Windows CI")\ndef test_uploads_a_file(page):\n    ...',
  },
  'QCR-F002/expected-failure': {
    fix: 'Say which bug makes the test fail and where it is tracked, in reason=. With strict=True the test fails as soon as the bug is fixed, so the mark does not stay forever.',
    bad: '@pytest.mark.xfail\ndef test_rounds_the_tax_up(cart):\n    ...',
    good: '@pytest.mark.xfail(reason="SHOP-142: the tax is rounded down", strict=True)\ndef test_rounds_the_tax_up(cart):\n    ...',
  },
  'QCR-D001': {
    fix: 'Delete the copy, or change it so that it checks another case. For the same steps with other data, use @pytest.mark.parametrize or subTest.',
    bad: 'def test_login_works(page):\n    login(page, "standard_user")\n    expect(page).to_have_url(re.compile("inventory"))\n\n\ndef test_login_works_for_standard_user(page):\n    login(page, "standard_user")\n    expect(page).to_have_url(re.compile("inventory"))',
    good: '@pytest.mark.parametrize("user", ["standard_user", "performance_glitch_user"])\ndef test_login_works(page, user):\n    login(page, user)\n    expect(page).to_have_url(re.compile("inventory"))',
  },
  'QCR-D001/title': {
    fix: 'Give each test a name that says what it checks. Python keeps only the last function with a name, so the first of the two never runs.',
    bad: 'def test_adds_an_item():\n    assert len(Cart().add("backpack").items) == 1\n\n\ndef test_adds_an_item():\n    assert Cart().add("backpack").add("onesie").total == 37.98',
    good: 'def test_adds_an_item():\n    assert len(Cart().add("backpack").items) == 1\n\n\ndef test_adds_the_prices_of_two_items():\n    assert Cart().add("backpack").add("onesie").total == 37.98',
  },
  'QCR-P001': {
    bad: 'def test_renders_cart(snapshot):\n    html = render_cart([{"name": "Backpack", "price": 29.99}])\n    assert html == snapshot',
    good: 'def test_renders_cart(snapshot):\n    html = render_cart([{"name": "Backpack", "price": 29.99}])\n    assert "Backpack" in html\n    assert "$29.99" in html\n    assert html == snapshot',
  },
  'QCR-C001/spy': {
    fix: 'Stop every patcher that you start: call self.addCleanup(patcher.stop) right after start(). A patch used as a decorator or in a with block, and the mocker fixture, undo themselves.',
    bad: 'class OrderTests(unittest.TestCase):\n    def setUp(self):\n        self.charge = patch("shop.payments.charge").start()',
    good: 'class OrderTests(unittest.TestCase):\n    def setUp(self):\n        patcher = patch("shop.payments.charge")\n        self.charge = patcher.start()\n        self.addCleanup(patcher.stop)',
  },
  'QCR-C001/env': {
    fix: 'Use monkeypatch.setenv, which pytest puts back after the test, or patch.dict(os.environ, {...}) in a with block.',
    bad: 'def test_uses_the_staging_api():\n    os.environ["API_URL"] = "https://api.example.test"\n    assert api_url() == "https://api.example.test"',
    good: 'def test_uses_the_staging_api(monkeypatch):\n    monkeypatch.setenv("API_URL", "https://api.example.test")\n    assert api_url() == "https://api.example.test"',
  },
  'QCR-C001/handle': {
    fix: 'Close it after the yield of a fixture, in tearDown, or with a with block, so that it is closed when the test fails too.',
    bad: 'def test_checkout():\n    driver = webdriver.Chrome()\n    driver.get("https://www.saucedemo.com")\n    assert "Swag Labs" in driver.title',
    good: '@pytest.fixture\ndef driver():\n    driver = webdriver.Chrome()\n    yield driver\n    driver.quit()\n\n\ndef test_checkout(driver):\n    driver.get("https://www.saucedemo.com")\n    assert "Swag Labs" in driver.title',
  },
  'QCR-C001/data': {
    fix: 'Delete what the test creates, in the test or after the yield of a fixture, so that the next run starts from the same data.',
    bad: 'def test_creates_an_order(api):\n    response = api.post("https://api.example.test/orders", json={"item": "backpack"})\n    assert response.status_code == 201',
    good: 'def test_creates_an_order(api):\n    response = api.post("https://api.example.test/orders", json={"item": "backpack"})\n    assert response.status_code == 201\n    api.delete(f"https://api.example.test/orders/{response.json()[\'id\']}")',
  },
  'QCR-N001': {
    bad: 'class TestApplyDiscount:\n    def test_ten_percent(self):\n        assert apply_discount(100, "SAVE10") == 90\n\n    def test_twenty_percent(self):\n        assert apply_discount(100, "SAVE20") == 80',
    good: 'class TestApplyDiscount:\n    def test_ten_percent(self):\n        assert apply_discount(100, "SAVE10") == 90\n\n    def test_rejects_unknown_code(self):\n        with pytest.raises(ValueError, match="Invalid code"):\n            apply_discount(100, "NOPE")',
  },
  'QCR-M001/subject': {
    bad: 'from shop.cart import Cart\n\n\n@patch("shop.cart.Cart")\ndef test_returns_total(cart_class):\n    cart_class.return_value.total.return_value = 42\n    assert Cart().total() == 42',
    good: 'from shop.cart import Cart\n\n\n@patch("shop.cart.tax_rate", return_value=0)\ndef test_returns_total(tax_rate):\n    assert Cart([{"price": 40}, {"price": 2}]).total() == 42',
  },
  'QCR-M001/stubbed': {
    bad: 'from shop.cart import get_total\n\n\n@patch("shop.cart.get_total", return_value=42)\ndef test_returns_total(mock_total):\n    assert get_total([{"price": 40}, {"price": 2}]) == 42',
    good: 'from shop.cart import get_total\n\n\n@patch("shop.cart.tax_rate", return_value=0)\ndef test_returns_total(tax_rate):\n    assert get_total([{"price": 40}, {"price": 2}]) == 42',
  },
  'QCR-M001/calls-only': {
    bad: 'def test_places_the_order(mailer):\n    place_order(cart, mailer)\n    mailer.send.assert_called_once()',
    good: 'def test_places_the_order(mailer):\n    order = place_order(cart, mailer)\n    assert order.status == "placed"\n    mailer.send.assert_called_once()',
  },
  'QCR-M001/everything': {
    bad: 'from shop.orders import OrderService\nfrom shop.payments import PaymentClient\n\n\n@patch("shop.orders.OrderService")\n@patch("shop.payments.PaymentClient")\ndef test_places_the_order(payment_client, order_service):\n    ...',
    good: 'from shop.orders import OrderService\nfrom shop.payments import PaymentClient\n\n\n@patch("shop.payments.PaymentClient")\ndef test_places_the_order(payment_client):\n    ...',
  },
  'QCR-M001/network': {
    bad: 'page.route("**/*", lambda route: route.fulfill(json={"items": []}))\npage.goto("https://www.saucedemo.com/cart.html")\nexpect(page.get_by_test_id("cart-list")).to_be_visible()',
    good: 'page.route("**/api/cart", lambda route: route.fulfill(json={"items": []}))\npage.goto("https://www.saucedemo.com/cart.html")\nexpect(page.get_by_test_id("cart-list")).to_be_visible()',
  },
  'QCR-X002': {
    bad: '# qa-core-review-disable-next-line QCR-W001\ntime.sleep(0.5)',
    good: '# qa-core-review-disable-next-line QCR-W001 -- the animation has no event to wait for\ntime.sleep(0.5)',
  },
};

const JAVA: Readonly<Record<string, Partial<Example> & { fix?: string }>> = {
  'QCR-A001': {
    bad: '@Test\nvoid userCanLogIn() {\n    driver.get("https://www.saucedemo.com");\n    driver.findElement(By.id("login-button")).click();\n}',
    good: '@Test\nvoid userCanLogIn() {\n    driver.get("https://www.saucedemo.com");\n    driver.findElement(By.id("login-button")).click();\n    assertEquals("Products", driver.findElement(By.className("title")).getText());\n}',
  },
  'QCR-A002': {
    bad: 'assertTrue(true);\nassertEquals(cart.total(), cart.total());',
    good: 'assertTrue(cart.items().contains(item));\nassertEquals(29.99, cart.total(), 0.001);',
  },
  'QCR-A003/incomplete': {
    fix: 'Finish the assertion: call a check on assertThat(...), such as isEqualTo(...) or isVisible(), and end a StepVerifier with verify() or verifyComplete().',
    bad: 'assertThat(cart.total());',
    good: 'assertThat(cart.total()).isEqualTo(29.99);',
  },
  'QCR-A003/unreachable': {
    fix: 'Take out the call that always throws before the assertion, such as a fail(...) left over from a test that was not written yet.',
    bad: 'cart.add("apple");\nfail("not written yet");\nassertEquals(1, cart.items().size());',
    good: 'cart.add("apple");\nassertEquals(1, cart.items().size());',
  },
  'QCR-A003/locator': {
    fix: 'Check what the element shows or does, for example isDisplayed() or its text. findElement never gives null (it throws when the element is missing), and a Playwright locator exists before the element does.',
    bad: 'assertNotNull(driver.findElement(By.id("checkout")));',
    good: 'assertTrue(driver.findElement(By.id("checkout")).isDisplayed());',
  },
  'QCR-A003/count': {
    bad: 'assertTrue(rows.size() >= 0);',
    good: 'assertEquals(3, rows.size());',
  },
  'QCR-A003/mock': {
    fix: 'Name the call you expect after verify(mock): verify(mailer).send(...). verify(mailer) by itself checks nothing.',
    bad: 'verify(mailer);',
    good: 'verify(mailer).send("ana", "receipt");',
  },
  'QCR-A003/soft': {
    fix: 'Call assertAll() on the soft assertion object at the end of the test, or let the framework report it: SoftAssertions.assertSoftly(...), a try-with-resources with AutoCloseableSoftAssertions, or the SoftAssertionsExtension.',
    bad: 'SoftAssertions softly = new SoftAssertions();\nsoftly.assertThat(cart.owner()).isEqualTo("ana");\nsoftly.assertThat(cart.size()).isEqualTo(2);',
    good: 'SoftAssertions softly = new SoftAssertions();\nsoftly.assertThat(cart.owner()).isEqualTo("ana");\nsoftly.assertThat(cart.size()).isEqualTo(2);\nsoftly.assertAll();',
  },
  'QCR-A004': {
    bad: 'for (Item item : api.items()) {\n    assertTrue(item.price() > 0);\n}',
    good: 'List<Item> items = api.items();\nassertFalse(items.isEmpty());\nfor (Item item : items) {\n    assertTrue(item.price() > 0);\n}',
  },
  'QCR-W001': {
    fix: 'Wait for a condition instead: new WebDriverWait(driver, timeout).until(...) in Selenium, an assertThat(locator) check in Playwright, or Awaitility. For timing failures that come and go, see qa-core-flaky.',
    bad: 'driver.findElement(By.id("add-to-cart-sauce-labs-backpack")).click();\nThread.sleep(3000);\nassertEquals("1", driver.findElement(By.className("shopping_cart_badge")).getText());',
    good: 'driver.findElement(By.id("add-to-cart-sauce-labs-backpack")).click();\nnew WebDriverWait(driver, Duration.ofSeconds(10))\n    .until(ExpectedConditions.textToBe(By.className("shopping_cart_badge"), "1"));',
  },
  'QCR-W001/implicit': {
    bad: 'driver.manage().timeouts().implicitlyWait(Duration.ofSeconds(30));',
    good: 'new WebDriverWait(driver, Duration.ofSeconds(10))\n    .until(ExpectedConditions.visibilityOfElementLocated(By.className("shopping_cart_badge")));',
  },
  'QCR-S001/xpath': {
    bad: 'driver.findElement(By.xpath("//div[2]/div[1]/div/form/input[3]")).click();',
    good: 'driver.findElement(By.id("login-button")).click();',
  },
  'QCR-S001/position': {
    bad: 'page.locator("ul.inventory_list > li:nth-child(3) button").click();',
    good: 'page.getByTestId("add-to-cart-sauce-labs-bolt-t-shirt").click();',
  },
  'QCR-S001/generated': {
    bad: 'driver.findElement(By.cssSelector(".css-1x2y3z4")).click();',
    good: 'driver.findElement(By.cssSelector("[data-test=\'checkout\']")).click();',
  },
  'QCR-S001/deep': {
    bad: 'driver.findElement(By.cssSelector("#root > div > div > main > section > button")).click();',
    good: 'driver.findElement(By.id("checkout")).click();',
  },
  'QCR-S001/pick': {
    bad: 'driver.findElements(By.className("inventory_item")).get(2).click();',
    good: 'driver.findElement(By.cssSelector("[data-test=\'add-to-cart-sauce-labs-bolt-t-shirt\']")).click();',
  },
  'QCR-E001': {
    fix: 'Take the assertion out of the try block, or throw the error again in the catch block. To go on after a failed check, use soft assertions (AssertJ SoftAssertions, TestNG SoftAssert).',
    bad: 'try {\n    assertEquals("$32.39", cart.total());\n} catch (Throwable ignored) {\n    // nothing\n}',
    good: 'assertEquals("$32.39", cart.total());',
  },
  'QCR-F002': {
    fix: 'Turn the test back on, or delete it. If it has to wait, say why in the annotation, with the ticket that tracks it: @Disabled("SHOP-123: the coupon service is down").',
    bad: '@Disabled\n@Test\nvoid appliesACoupon() {\n    assertEquals(9.0, cart.apply("SAVE10"), 0.001);\n}',
    good: '@Test\nvoid appliesACoupon() {\n    assertEquals(9.0, cart.apply("SAVE10"), 0.001);\n}',
  },
  'QCR-D001': {
    fix: 'Delete the copy, or change it so that it checks another case. For the same steps with other data, write one @ParameterizedTest, or one test with a TestNG @DataProvider.',
    bad: '@Test\nvoid addsAnApple() {\n    cart.add("apple");\n    assertEquals(1, cart.size());\n}\n\n@Test\nvoid addsAPear() {\n    cart.add("apple");\n    assertEquals(1, cart.size());\n}',
    good: '@ParameterizedTest\n@ValueSource(strings = {"apple", "pear"})\nvoid addsAnItem(String name) {\n    cart.add(name);\n    assertEquals(1, cart.size());\n}',
  },
  'QCR-D001/title': {
    bad: '@Test\n@DisplayName("adds an item")\nvoid addsAnApple() { ... }\n\n@Test\n@DisplayName("adds an item")\nvoid addsAPear() { ... }',
    good: '@Test\n@DisplayName("adds an apple")\nvoid addsAnApple() { ... }\n\n@Test\n@DisplayName("adds a pear")\nvoid addsAPear() { ... }',
  },
  'QCR-P001': {
    bad: '@Test\nvoid printsTheReceipt() {\n    Approvals.verify(cart.receipt());\n}',
    good: '@Test\nvoid printsTheReceipt() {\n    assertEquals(29.99, cart.total(), 0.001);\n    Approvals.verify(cart.receipt());\n}',
  },
  'QCR-C001/spy': {
    fix: 'Open the static mock in a try-with-resources, so that it is closed when the test fails too, or close it in an @AfterEach method.',
    bad: 'MockedStatic<Clock> clock = mockStatic(Clock.class);\nclock.when(Clock::now).thenReturn(NOON);',
    good: 'try (MockedStatic<Clock> clock = mockStatic(Clock.class)) {\n    clock.when(Clock::now).thenReturn(NOON);\n    assertEquals("12:00", receipt.time());\n}',
  },
  'QCR-C001/env': {
    fix: 'Clear the property, or set it back to its old value, in an @AfterEach method. A method that runs after the test also runs when the test fails.',
    bad: '@Test\nvoid usesEuros() {\n    System.setProperty("shop.currency", "EUR");\n    assertEquals("EUR", Prices.currency());\n}',
    good: '@AfterEach\nvoid clearTheCurrency() {\n    System.clearProperty("shop.currency");\n}\n\n@Test\nvoid usesEuros() {\n    System.setProperty("shop.currency", "EUR");\n    assertEquals("EUR", Prices.currency());\n}',
  },
  'QCR-C001/handle': {
    fix: 'Quit or close it in an @AfterEach or @AfterMethod method, or open it in a try-with-resources, so that it is closed when the test fails too.',
    bad: '@Test\nvoid showsTheLoginPage() {\n    WebDriver driver = new ChromeDriver();\n    driver.get("https://www.saucedemo.com");\n    assertEquals("Swag Labs", driver.getTitle());\n}',
    good: 'private WebDriver driver;\n\n@BeforeEach\nvoid start() {\n    driver = new ChromeDriver();\n}\n\n@AfterEach\nvoid stop() {\n    driver.quit();\n}',
  },
  'QCR-C001/data': {
    bad: 'given().body(order).post("/orders").then().statusCode(201);',
    good: 'String id = given().body(order).post("/orders").then().statusCode(201).extract().path("id");\ngiven().delete("/orders/" + id).then().statusCode(204);',
  },
  'QCR-N001': {
    bad: '@Test\nvoid addsAnItem() { ... }\n\n@Test\nvoid totalsTheCart() { ... }',
    good: '@Test\nvoid addsAnItem() { ... }\n\n@Test\nvoid rejectsANegativeQuantity() {\n    assertThrows(IllegalArgumentException.class, () -> cart.add("apple", -1));\n}',
  },
  'QCR-M001/subject': {
    fix: 'Mock what the class under test depends on, not the class itself. Make the real object with new, or with @InjectMocks.',
    bad: '@Mock Prices prices;\n\n@Test\nvoid readsThePrice() {\n    when(prices.of("apple")).thenReturn(99);\n    assertEquals(99, prices.of("apple"));\n}',
    good: '@Mock PriceTable table;\n@InjectMocks Prices prices;\n\n@Test\nvoid readsThePrice() {\n    when(table.lookup("apple")).thenReturn(99);\n    assertEquals(99, prices.of("apple"));\n}',
  },
  'QCR-M001/stubbed': {
    fix: 'Call the real method and check what it returns. Give fixed replies only to the things it depends on.',
    bad: 'when(gateway.fee("4111")).thenReturn(30);\nassertEquals(30, gateway.fee("4111"));',
    good: 'when(gateway.fee("4111")).thenReturn(30);\nassertEquals(1030, checkout.total(cart, "4111"));',
  },
  'QCR-M001/calls-only': {
    bad: 'checkout.pay(cart, "4111");\nverify(mailer).send("ana", "receipt");',
    good: 'Receipt receipt = checkout.pay(cart, "4111");\nassertEquals("paid", receipt.status());\nverify(mailer).send("ana", "receipt");',
  },
  'QCR-M001/network': {
    bad: 'page.route("**/*", route -> route.fulfill(new Route.FulfillOptions().setBody("{}")));\nassertThat(page.locator(".inventory_item")).hasCount(0);',
    good: 'page.route("**/api/recommendations", route -> route.fulfill(new Route.FulfillOptions().setBody("[]")));\nassertThat(page.locator(".inventory_item")).hasCount(6);',
  },
  'QCR-X002': {
    bad: '// qa-core-review-disable-next-line QCR-W001\nThread.sleep(500);',
    good: '// qa-core-review-disable-next-line QCR-W001 -- the animation has no event to wait for\nThread.sleep(500);',
  },
};

/** Ruby wording: RSpec expectations, rspec-mocks and Capybara. */
const RUBY: Readonly<Record<string, Partial<Example> & { fix?: string }>> = {
  'QCR-A001': {
    bad: "it 'logs in' do\n  visit '/'\n  click_button 'Login'\nend",
    good: "it 'logs in' do\n  visit '/'\n  click_button 'Login'\n  expect(page).to have_current_path('/inventory.html')\nend",
  },
  'QCR-A002': {
    bad: 'expect(true).to be(true)\nexpect(cart.total).to eq(cart.total)',
    good: "expect(cart.items).to include(backpack)\nexpect(cart.total).to eq(29.99)",
  },
  'QCR-A003/incomplete': {
    fix: 'Finish the expectation with .to and a matcher. expect(x) alone, and x.should with no matcher, check nothing.',
    bad: 'expect(cart.items)',
    good: 'expect(cart.items).to contain_exactly(backpack)',
  },
  'QCR-A003/unreachable': {
    fix: 'Take out the return, next or raise before the expectation, or move the expectation above it.',
    bad: 'next\nexpect(cart.items).to be_empty',
    good: 'expect(cart.items).to be_empty',
  },
  'QCR-A003/locator': {
    fix: 'Check what the element shows, with a Capybara matcher. find raises when the element is missing, so what it returns is never nil or false.',
    bad: "expect(find('#checkout')).to be_truthy",
    good: "expect(page).to have_button('Checkout')",
  },
  'QCR-A003/count': {
    bad: 'expect(cart.items.size).to be >= 0',
    good: 'expect(cart.items.size).to eq(3)',
  },
  'QCR-A004': {
    fix: 'Check outside the if or the loop, or first check that there is something to loop over. Capybara matchers wait for the page, so an if around them is rarely needed.',
    bad: "all('.inventory_item_price').each do |price|\n  expect(price.text).to start_with('$')\nend",
    good: "expect(page).to have_css('.inventory_item_price', count: 6)\nall('.inventory_item_price').each do |price|\n  expect(price.text).to start_with('$')\nend",
  },
  'QCR-W001': {
    fix: 'Wait for a condition instead: a Capybara matcher such as have_css or have_content waits by itself, and Selenium::WebDriver::Wait#until waits for any condition.',
    bad: "click_button 'Add to cart'\nsleep 3\nexpect(page).to have_css('.shopping_cart_badge', text: '1')",
    good: "click_button 'Add to cart'\nexpect(page).to have_css('.shopping_cart_badge', text: '1')",
  },
  'QCR-W001/implicit': {
    bad: 'driver.manage.timeouts.implicit_wait = 10',
    good: 'Selenium::WebDriver::Wait.new(timeout: 10).until { driver.find_element(css: ".shopping_cart_badge").displayed? }',
  },
  'QCR-S001/xpath': {
    bad: "find(:xpath, '/html/body/div/div[2]/button').click",
    good: "click_button 'Add to cart'",
  },
  'QCR-S001/position': {
    bad: "find('.inventory_list > div:nth-child(2) button').click",
    good: "find('[data-test=\"add-to-cart-sauce-labs-backpack\"]').click",
  },
  'QCR-S001/generated': {
    bad: "find('.css-1q2w3e4').click",
    good: "click_button 'Checkout'",
  },
  'QCR-S001/deep': {
    bad: "find('#root > div > main > section > button').click",
    good: "click_button 'Checkout'",
  },
  'QCR-S001/pick': {
    bad: "all('.inventory_item')[2].click_button('Add to cart')",
    good: "find('.inventory_item', text: 'Sauce Labs Backpack').click_button('Add to cart')",
  },
  'QCR-E001': {
    fix: 'Take the expectation out of begin/rescue, or raise again in the rescue clause. rescue Exception catches a failed RSpec expectation, and a bare rescue catches a failed Capybara assert_ method.',
    bad: "begin\n  expect(page).to have_content('Thank you for your order!')\nrescue Exception => e\n  puts e.message\nend",
    good: "expect(page).to have_content('Thank you for your order!')",
  },
  'QCR-F001': {
    fix: 'Remove the focus before you commit: fit, fdescribe, fscenario and focus: true. To stop it from coming back, let CI fail on focused examples, for example with config.filter_run_when_matching :focus only outside CI.',
    bad: "fit 'adds an item' do\n  # ...\nend",
    good: "it 'adds an item' do\n  # ...\nend",
  },
  'QCR-F002': {
    fix: 'Turn the example back on, or delete it. If it has to wait, skip it on a condition and say why, with the ticket that tracks it.',
    bad: "xit 'rejects an empty password' do\n  # ...\nend",
    good: "it 'uploads a file' do\n  skip 'the file picker is not supported on Windows CI' if Gem.win_platform?\n  # ...\nend",
  },
  'QCR-F002/expected-failure': {
    bad: "pending 'rounds the tax up' do\n  # ...\nend",
    good: "# Fails until SHOP-142 is fixed: the tax is rounded down.\npending 'rounds the tax up' do\n  # ...\nend",
  },
  'QCR-D001': {
    bad: "it 'logs in' do\n  login('standard_user')\n  expect(page).to have_current_path('/inventory.html')\nend\n\nit 'logs in as the standard user' do\n  login('standard_user')\n  expect(page).to have_current_path('/inventory.html')\nend",
    good: "%w[standard_user performance_glitch_user].each do |user|\n  it \"logs in as #{user}\" do\n    login(user)\n    expect(page).to have_current_path('/inventory.html')\n  end\nend",
  },
  'QCR-D001/title': {
    bad: "it 'adds an item' do\n  expect(Cart.new.add('backpack').items.size).to eq(1)\nend\n\nit 'adds an item' do\n  expect(Cart.new.add('backpack').add('onesie').total).to eq(37.98)\nend",
    good: "it 'adds an item' do\n  expect(Cart.new.add('backpack').items.size).to eq(1)\nend\n\nit 'adds the prices of two items' do\n  expect(Cart.new.add('backpack').add('onesie').total).to eq(37.98)\nend",
  },
  'QCR-N001': {
    bad: "describe '#apply' do\n  it 'applies ten percent' do\n    expect(Discount.apply(100, 'SAVE10')).to eq(90)\n  end\n\n  it 'applies twenty percent' do\n    expect(Discount.apply(100, 'SAVE20')).to eq(80)\n  end\nend",
    good: "describe '#apply' do\n  it 'applies ten percent' do\n    expect(Discount.apply(100, 'SAVE10')).to eq(90)\n  end\n\n  it 'rejects an unknown code' do\n    expect { Discount.apply(100, 'NOPE') }.to raise_error(Discount::Unknown)\n  end\nend",
  },
  'QCR-M001/subject': {
    fix: 'Double what the class under test depends on, not the class itself. Make the real object with described_class.new.',
    bad: 'let(:cart) { instance_double(Cart, total: 42) }',
    good: 'let(:tax) { instance_double(TaxTable, rate: 0) }\nlet(:cart) { described_class.new(tax: tax) }',
  },
  'QCR-M001/stubbed': {
    fix: 'Call the real method and check what it returns. Stub only what it depends on.',
    bad: 'allow(cart).to receive(:total).and_return(42)\nexpect(cart.total).to eq(42)',
    good: 'allow(tax).to receive(:rate).and_return(0)\nexpect(cart.total).to eq(42)',
  },
  'QCR-M001/calls-only': {
    bad: "checkout.pay(cart)\nexpect(mailer).to have_received(:deliver)",
    good: "receipt = checkout.pay(cart)\nexpect(receipt.status).to eq(:paid)\nexpect(mailer).to have_received(:deliver)",
  },
  'QCR-M001/network': {
    bad: "stub_request(:any, /.*/).to_return(body: '[]')\nexpect(page).to have_no_css('.inventory_item')",
    good: "stub_request(:get, 'https://api.example.test/recommendations').to_return(body: '[]')\nexpect(page).to have_css('.inventory_item', count: 6)",
  },
  'QCR-P001': {
    bad: "expect(order.to_h).to match_snapshot('order')",
    good: "expect(order.to_h).to match_snapshot('order')\nexpect(order.to_h[:total]).to eq(15.98)",
  },
  'QCR-C001/env': {
    fix: 'Set the variable for one example only, with ClimateControl.modify or an around hook that puts the old value back.',
    bad: "ENV['SHOP_API_HOST'] = 'https://api.example.test'",
    good: "around do |example|\n  ClimateControl.modify(SHOP_API_HOST: 'https://api.example.test') { example.run }\nend",
  },
  'QCR-C001/timers': {
    fix: 'Freeze time with a block, or call Timecop.return in an after hook.',
    bad: 'Timecop.freeze(Time.utc(2026, 11, 27))',
    good: 'Timecop.freeze(Time.utc(2026, 11, 27)) do\n  expect(Sale.active?).to be(true)\nend',
  },
  'QCR-C001/handle': {
    fix: 'Close what the test opens: quit the driver in an after hook or an ensure clause, and use the block form of Tempfile.create and File.open.',
    bad: 'driver = Selenium::WebDriver.for :chrome',
    good: 'driver = Selenium::WebDriver.for :chrome\n# ...\nensure\n  driver&.quit',
  },
  'QCR-C001/data': {
    bad: "post '/orders', order.to_json",
    good: "post '/orders', order.to_json\ndelete \"/orders/#{JSON.parse(last_response.body)['id']}\"",
  },
  'QCR-X002': {
    bad: '# qa-core-review-disable-next-line QCR-W001\nsleep 1',
    good: '# qa-core-review-disable-next-line QCR-W001 -- the animation has no event to wait for\nsleep 1',
  },
};

/** Robot Framework wording. A keyword check, not a function call. */
const ROBOT: Readonly<Record<string, { fix?: string; bad?: string; good?: string }>> = {
  'QCR-A001': {
    bad: 'User can check out\n    Go To    https://www.saucedemo.com',
    good: 'User can check out\n    Go To    https://www.saucedemo.com\n    Should Be Equal    ${total}    32.39',
  },
  'QCR-A002': {
    bad: 'Should Be Equal    1    1',
    good: 'Should Be Equal    ${total}    32.39',
  },
  'QCR-W001': {
    fix: 'Wait for the page to contain the text, or for an element to be visible. Sleep always waits the full time.',
    bad: 'Sleep    2s',
    good: 'Wait Until Page Contains    Products',
  },
  'QCR-S001/xpath': {
    fix: 'Prefer an id or a test id. An XPath that walks from /html/body breaks when the layout changes.',
    bad: 'Click Element    xpath=/html/body/div/div[1]/button',
    good: 'Click Element    id=login-button',
  },
  'QCR-A003/incomplete': {
    fix: 'Give the keyword the value it must compare with. A `...` row continues the row above, so a long expected value can go there.',
    bad: 'Should Be Equal    ${message}',
    good: 'Should Be Equal    ${message}\n    ...    Epic sadface: Username is required',
  },
  'QCR-A003/unreachable': {
    fix: 'Move the check before Fail, Pass Execution or RETURN, or remove the early exit.',
    bad: 'Pass Execution    done\n    Element Text Should Be    css=.shopping_cart_badge    1',
    good: 'Element Text Should Be    css=.shopping_cart_badge    1',
  },
  'QCR-A003/count': {
    bad: 'Get Element Count    css=.inventory_item    >=    0',
    good: 'Get Element Count    css=.inventory_item    ==    6',
  },
  'QCR-A004': {
    fix: 'Check outside the IF or FOR, or fail when the branch is not taken. Run Keyword If is an IF too.',
    bad: 'IF    ${tax_shown}\n        Element Should Contain    css=.summary_tax_label    Tax\n    END',
    good: 'Element Should Contain    css=.summary_tax_label    Tax',
  },
  'QCR-E001': {
    fix: 'Take the check out of TRY, Run Keyword And Ignore Error or Run Keyword And Return Status, or check the result they give back. A handler that only logs lets the test pass.',
    bad: 'Run Keyword And Ignore Error    Title Should Be    Swag Labs',
    good: 'Title Should Be    Swag Labs',
  },
  'QCR-D001': {
    fix: 'Delete the copy, or make it test another case. For many rows of the same steps, use a Test Template.',
    bad: 'Add the backpack\n    Add To Cart    sauce-labs-backpack\n    Cart Badge Should Show "1"\n\nAdd the backpack again\n    Add To Cart    sauce-labs-backpack\n    Cart Badge Should Show "1"',
    good: 'Add the backpack\n    Add To Cart    sauce-labs-backpack\n    Cart Badge Should Show "1"\n\nAdd the bike light\n    Add To Cart    sauce-labs-bike-light\n    Cart Badge Should Show "1"',
  },
  'QCR-N001': {
    bad: '*** Test Cases ***\nStandard user logs in\n    Login As    standard_user\n    Login Should Succeed\n\nProblem user logs in\n    Login As    problem_user\n    Login Should Succeed',
    good: '*** Test Cases ***\nStandard user logs in\n    Login As    standard_user\n    Login Should Succeed\n\nLocked user is rejected\n    Login As    locked_out_user\n    Login Should Fail With "Sorry, this user has been locked out."',
  },
  'QCR-F002': {
    fix: 'Remove the robot:skip tag, or skip only when a condition holds, with Skip If and the reason.',
    bad: '[Tags]    robot:skip',
    good: "Skip If    '${BROWSER}' == 'firefox'    the coupon field differs on Firefox",
  },
  'QCR-C001/handle': {
    fix: 'Close the browser in the test or in Test Teardown, so it is closed when the test fails too.',
    bad: 'Open Browser    https://www.saucedemo.com    chrome',
    good: 'Open Browser    https://www.saucedemo.com    chrome\n    Title Should Be    Swag Labs\n    Close Browser',
  },
  'QCR-X002': {
    bad: '# qa-core-review-disable-next-line QCR-W001\n    Sleep    1s',
    good: '# qa-core-review-disable-next-line QCR-W001 -- the animation has no event to wait for\n    Sleep    1s',
  },
};

/** Go wording: `if got != want { t.Errorf(...) }` is the check, and testify where a file uses it. */
const GO: Readonly<Record<string, { fix?: string; bad?: string; good?: string }>> = {
  'QCR-A001': {
    fix: 'Compare what the code returns with what you expect, and call t.Errorf or t.Fatalf when they differ, or use a testify assert or require check. t.Log only prints.',
    bad: 'func TestAddItem(t *testing.T) {\n    c := cart.New()\n    c.Add("sauce-labs-backpack", 1)\n}',
    good: 'func TestAddItem(t *testing.T) {\n    c := cart.New()\n    c.Add("sauce-labs-backpack", 1)\n    if got := c.Total(); got != 2999 {\n        t.Errorf("Total() = %d, want 2999", got)\n    }\n}',
  },
  'QCR-A002': {
    bad: 'want := got\nif got != want {\n    t.Errorf("got %d, want %d", got, want)\n}\nassert.True(t, true)',
    good: 'if got := c.Total(); got != 2999 {\n    t.Errorf("Total() = %d, want 2999", got)\n}\nassert.Equal(t, 2999, c.Total())',
  },
  'QCR-A003/unreachable': {
    fix: 'Move the check before the return, t.Fatal or t.FailNow, or remove the early exit.',
    bad: 't.Fatal("not built yet")\nassert.Equal(t, 1, c.Len())',
    good: 'assert.Equal(t, 1, c.Len())',
  },
  'QCR-A003/count': {
    bad: 'assert.GreaterOrEqual(t, len(items), 0)\nif len(items) < 0 {\n    t.Error("no items")\n}',
    good: 'assert.Len(t, items, 6)',
  },
  'QCR-A004': {
    fix: 'Check the length of the list before the loop, or check outside the condition. In a table test, range over rows written in the test.',
    bad: 'for _, p := range svc.List() {\n    if p.Price <= 0 {\n        t.Errorf("%s has no price", p.SKU)\n    }\n}',
    good: 'products := svc.List()\nrequire.Len(t, products, 6)\nfor _, p := range products {\n    assert.Positive(t, p.Price, p.SKU)\n}',
  },
  'QCR-W001': {
    fix: 'Wait for the condition instead: require.Eventually, a channel the code closes when it is done, or a fake clock. time.Sleep always waits the full time.',
    bad: 'go worker.Run()\ntime.Sleep(2 * time.Second)\nassert.Equal(t, "SHIPPED", order.Status())',
    good: 'go worker.Run()\nrequire.Eventually(t, func() bool { return order.Status() == "SHIPPED" }, 2*time.Second, 20*time.Millisecond)',
  },
  'QCR-F002': {
    fix: 'Remove the t.Skip, or skip only when a condition holds, with the reason: if testing.Short() { t.Skip("...") }.',
    bad: 't.Skip("flaky")',
    good: 'if testing.Short() {\n    t.Skip("calls https://api.example.test")\n}',
  },
  'QCR-D001': {
    fix: 'Delete the copy, or make it test another case. For many inputs to the same steps, write a table test with t.Run.',
    bad: 'func TestStandardRate(t *testing.T) { ... }\nfunc TestStandardRateUS(t *testing.T) { ... } // the same body',
    good: 'for _, tt := range []struct{ name, country string; want int64 }{\n    {"domestic", "US", 599},\n    {"international", "DE", 1899},\n} {\n    t.Run(tt.name, func(t *testing.T) { ... })\n}',
  },
  'QCR-N001': {
    bad: 'func TestApplyTenPercent(t *testing.T) { ... }\nfunc TestApplyTwentyPercent(t *testing.T) { ... }',
    good: 'func TestApplyRejectsUnknownCode(t *testing.T) {\n    _, err := pricing.Apply(10000, "NOPE")\n    require.ErrorIs(t, err, pricing.ErrUnknownCode)\n}',
  },
  'QCR-C001/env': {
    fix: 'Use t.Setenv, which sets the variable back when the test ends.',
    bad: 'os.Setenv("API_URL", srv.URL)',
    good: 't.Setenv("API_URL", srv.URL)',
  },
  'QCR-C001/handle': {
    fix: 'Close it with defer or t.Cleanup right after it is made, or in TearDownTest of the suite.',
    bad: 'srv := httptest.NewServer(handler)',
    good: 'srv := httptest.NewServer(handler)\nt.Cleanup(srv.Close)',
  },
  'QCR-M001/calls-only': {
    bad: 'gw.On("Charge", mock.Anything, int64(3239)).Return("ch_1", nil)\n_, _ = svc.Pay(ctx, card, 3239)\ngw.AssertExpectations(t)',
    good: 'gw.On("Charge", mock.Anything, int64(3239)).Return("ch_1", nil)\nreceipt, err := svc.Pay(ctx, card, 3239)\nrequire.NoError(t, err)\nassert.Equal(t, "ch_1", receipt.ChargeID)\ngw.AssertExpectations(t)',
  },
  'QCR-X002': {
    bad: '// qa-core-review-disable-next-line QCR-W001\ntime.Sleep(10 * time.Millisecond)',
    good: '// qa-core-review-disable-next-line QCR-W001 -- the cache has no clock to inject\ntime.Sleep(10 * time.Millisecond)',
  },
};

// C#: NUnit, xUnit and MSTest, with Playwright for .NET, Selenium, FluentAssertions, Moq and NSubstitute.
const CSHARP: Readonly<Record<string, Partial<Example> & { fix?: string }>> = {
  'QCR-A001': {
    bad: '[Test]\npublic void UserCanLogIn()\n{\n    driver.Navigate().GoToUrl("https://www.saucedemo.com");\n    driver.FindElement(By.Id("login-button")).Click();\n}',
    good: '[Test]\npublic void UserCanLogIn()\n{\n    driver.Navigate().GoToUrl("https://www.saucedemo.com");\n    driver.FindElement(By.Id("login-button")).Click();\n    Assert.That(driver.FindElement(By.ClassName("title")).Text, Is.EqualTo("Products"));\n}',
  },
  'QCR-A002': {
    bad: 'Assert.IsTrue(true);\nAssert.That(cart.Total, Is.EqualTo(cart.Total));',
    good: 'Assert.That(cart.Items, Has.Member(item));\nAssert.That(cart.Total, Is.EqualTo(29.99m));',
  },
  'QCR-A003/incomplete': {
    fix: 'Finish the assertion: call a check after Should(), such as Be(...) or BeTrue(); name the call after Received() (sub.Received().Send(...)); give Expect(...) a matcher such as ToBeVisibleAsync().',
    bad: 'cart.Total.Should();\nmailer.Received();',
    good: 'cart.Total.Should().Be(29.99m);\nmailer.Received().Send("ada@example.test");',
  },
  'QCR-A003/unreachable': {
    fix: 'Move the assertion before the return, throw or Assert.Pass(), or remove the early exit.',
    bad: 'Assert.Pass("done");\nAssert.That(cart.Count, Is.EqualTo(1));',
    good: 'Assert.That(cart.Count, Is.EqualTo(1));',
  },
  'QCR-A003/unawaited': {
    fix: 'Put await before the assertion and make the test async Task. Playwright Expect(...) matchers, and Assert.ThrowsAsync of xUnit and MSTest, return a task that is lost without await.',
    bad: 'Expect(Page.GetByRole(AriaRole.Button, new() { Name = "Checkout" })).ToBeVisibleAsync();\nAssert.ThrowsAsync<InvalidOperationException>(() => orders.PayAsync("o-9"));',
    good: 'await Expect(Page.GetByRole(AriaRole.Button, new() { Name = "Checkout" })).ToBeVisibleAsync();\nawait Assert.ThrowsAsync<InvalidOperationException>(() => orders.PayAsync("o-9"));',
  },
  'QCR-A003/locator': {
    fix: 'Check what the element shows or does, for example Displayed or its Text. FindElement never gives null (it throws when the element is missing), and a Playwright locator exists before the element does.',
    bad: 'Assert.IsNotNull(driver.FindElement(By.Id("checkout")));',
    good: 'Assert.IsTrue(driver.FindElement(By.Id("checkout")).Displayed);\nawait Expect(Page.Locator("#checkout")).ToBeVisibleAsync();',
  },
  'QCR-A003/count': {
    bad: 'Assert.That(rows.Count, Is.GreaterThanOrEqualTo(0));',
    good: 'Assert.That(rows, Has.Count.EqualTo(3));',
  },
  'QCR-A003/mock': {
    fix: 'Name the call you expect after Received(): mailer.Received(1).Send(...). mailer.Received() by itself checks nothing.',
    bad: 'mailer.Received();',
    good: 'mailer.Received(1).Send("ada@example.test", Arg.Any<string>());',
  },
  'QCR-A004': {
    bad: 'foreach (var item in api.Items())\n{\n    Assert.That(item.Price, Is.GreaterThan(0m));\n}',
    good: 'var items = api.Items();\nAssert.That(items, Is.Not.Empty);\nAssert.That(items.Select(i => i.Price), Is.All.GreaterThan(0m));',
  },
  'QCR-W001': {
    bad: 'driver.FindElement(By.Id("add-to-cart-sauce-labs-backpack")).Click();\nThread.Sleep(3000);',
    good: 'driver.FindElement(By.Id("add-to-cart-sauce-labs-backpack")).Click();\nnew WebDriverWait(driver, TimeSpan.FromSeconds(10)).Until(d => d.FindElement(By.ClassName("shopping_cart_badge")).Text == "1");\nawait Expect(Page.Locator(".shopping_cart_badge")).ToHaveTextAsync("1");',
  },
  'QCR-W001/implicit': {
    bad: 'driver.Manage().Timeouts().ImplicitWait = TimeSpan.FromSeconds(30);',
    good: 'new WebDriverWait(driver, TimeSpan.FromSeconds(10)).Until(d => d.FindElement(By.Id("checkout")).Displayed);',
  },
  'QCR-S001/xpath': {
    bad: 'driver.FindElement(By.XPath("//div[3]/div[2]/button[2]")).Click();',
    good: 'driver.FindElement(By.CssSelector("[data-test=\'add-to-cart-sauce-labs-backpack\']")).Click();',
  },
  'QCR-S001/position': {
    bad: 'await Page.Locator("#root > div > div:nth-child(2) > button").ClickAsync();',
    good: 'await Page.GetByRole(AriaRole.Button, new() { Name = "Add to cart" }).ClickAsync();',
  },
  'QCR-S001/generated': {
    bad: 'driver.FindElement(By.ClassName("css-1q2w3e4")).Click();',
    good: 'driver.FindElement(By.CssSelector("[data-test=\'checkout\']")).Click();',
  },
  'QCR-S001/deep': {
    bad: 'await Page.Locator("main > div > ul > li > span > a").ClickAsync();',
    good: 'await Page.GetByRole(AriaRole.Link, new() { Name = "Sauce Labs Backpack" }).ClickAsync();',
  },
  'QCR-S001/pick': {
    bad: 'driver.FindElements(By.ClassName("inventory_item_name"))[2].Click();',
    good: 'driver.FindElement(By.LinkText("Sauce Labs Bolt T-Shirt")).Click();',
  },
  'QCR-E001': {
    fix: 'Take the assertion out of the try block, or rethrow with throw; in the catch. In C# a failed assertion is an exception (AssertionException, XunitException, AssertFailedException), so catch (Exception) and a bare catch hide it.',
    bad: 'try\n{\n    Assert.That(total.Text, Is.EqualTo("$32.39"));\n}\ncatch (Exception e)\n{\n    Console.WriteLine(e.Message);\n}',
    good: 'Assert.That(total.Text, Is.EqualTo("$32.39"));',
  },
  'QCR-F002': {
    fix: 'Run the test again, or delete it. To skip only where it cannot run, use a condition: Assume.That(...), [Platform(...)], or Skip.If(...) with a reason.',
    bad: '[Test, Ignore("flaky")]\npublic void RejectsEmptyPassword() { }',
    good: '[Fact(Skip = "File picker is not supported on Windows CI", SkipWhen = nameof(OnWindows))]\npublic void UploadsAFile() { }',
  },
  'QCR-D001': {
    fix: 'Delete the copy, or turn the copies into one data-driven test: [TestCase] in NUnit, [Theory] with [InlineData] in xUnit, [DataRow] in MSTest.',
    bad: '[Test] public void LoginWorks() { LogIn("standard_user"); AssertOnInventory(); }\n[Test] public void LoginWorksAgain() { LogIn("standard_user"); AssertOnInventory(); }',
    good: '[TestCase("standard_user")]\n[TestCase("performance_glitch_user")]\npublic void LoginWorks(string user) { LogIn(user); AssertOnInventory(); }',
  },
  'QCR-N001': {
    bad: '[Test] public void AppliesTenPercent() => Assert.That(discounts.Apply(100m, "SAVE10"), Is.EqualTo(90m));\n[Test] public void AppliesTwentyPercent() => Assert.That(discounts.Apply(100m, "SAVE20"), Is.EqualTo(80m));',
    good: '[Test] public void RejectsAnUnknownCode() => Assert.Throws<InvalidCouponException>(() => discounts.Apply(100m, "NOPE"));',
  },
  'QCR-M001/subject': {
    bad: 'var service = new Mock<IDiscountService>();\nservice.Setup(s => s.Apply(100m, "SAVE10")).Returns(90m);',
    good: 'var coupons = new Mock<ICouponRepository>();\nvar service = new DiscountService(coupons.Object);',
  },
  'QCR-M001/stubbed': {
    bad: 'repository.FindById(3).Returns(new User("kim"));\nrepository.FindById(3).Name.Should().Be("kim");',
    good: 'repository.FindById(3).Returns(new User("kim"));\nservice.DisplayName(3).Should().Be("kim");',
  },
  'QCR-M001/calls-only': {
    bad: 'service.Register("ada@example.test");\nmailer.Received(1).Send(Arg.Any<Mail>());',
    good: 'var user = service.Register("ada@example.test");\nuser.IsActive.Should().BeFalse();\nmailer.Received(1).Send(Arg.Any<Mail>());',
  },
  'QCR-M001/network': {
    bad: 'await Page.RouteAsync("**/*", route => route.FulfillAsync(new() { Body = "<h1>Products</h1>" }));',
    good: 'await Page.RouteAsync("**/api/recommendations", route => route.FulfillAsync(new() { Json = new[] { "backpack" } }));',
  },
  'QCR-P001': {
    bad: 'return Verifier.Verify(invoice.ToText());',
    good: 'invoice.ToText().Should().Contain("Total: $32.39");\nawait Verifier.Verify(invoice.ToText());',
  },
  'QCR-C001/handle': {
    fix: 'Quit the driver or close the browser in the test, in [TearDown], [TestCleanup] or Dispose(), or declare it with using.',
    bad: 'var driver = new FirefoxDriver();\ndriver.Navigate().GoToUrl("https://www.saucedemo.com");',
    good: 'using var driver = new FirefoxDriver();\ndriver.Navigate().GoToUrl("https://www.saucedemo.com");',
  },
  'QCR-C001/env': {
    bad: 'Environment.SetEnvironmentVariable("SHOP_BETA_PRICING", "1");',
    good: '[TearDown]\npublic void ResetFlags() => Environment.SetEnvironmentVariable("SHOP_BETA_PRICING", null);',
  },
  'QCR-C001/data': {
    bad: 'var response = await client.PostAsJsonAsync("/orders", order);',
    good: 'var response = await client.PostAsJsonAsync("/orders", order);\nvar created = await response.Content.ReadFromJsonAsync<OrderDto>();\nawait client.DeleteAsync($"/orders/{created!.Id}");',
  },
  'QCR-X002': {
    bad: '// qa-core-review-disable-next-line QCR-W001\nThread.Sleep(500);',
    good: '// qa-core-review-disable-next-line QCR-W001 -- the animation has no event to wait for\nThread.Sleep(500);',
  },
};

const PHP: Readonly<Record<string, Partial<Example> & { fix?: string }>> = {
  'QCR-A001': {
    bad: "public function testUserCanLogIn(): void\n{\n    $this->driver->get('https://www.saucedemo.com');\n    $this->driver->findElement(WebDriverBy::id('login-button'))->click();\n}",
    good: "public function testUserCanLogIn(): void\n{\n    $this->driver->get('https://www.saucedemo.com');\n    $this->driver->findElement(WebDriverBy::id('login-button'))->click();\n    $this->assertSame('Products', $this->driver->findElement(WebDriverBy::className('title'))->getText());\n}",
  },
  'QCR-A002': {
    bad: '$this->assertTrue(true);\n$this->assertSame($cart->total(), $cart->total());',
    good: "$this->assertContains('sauce-labs-backpack', $cart->skus());\n$this->assertSame(2999, $cart->total());",
  },
  'QCR-A003/unreachable': {
    fix: 'Move the assertion above the return, the throw or the $this->fail() call, or take the early exit out.',
    bad: 'return;\n$this->assertCount(1, $cart->lines());',
    good: '$this->assertCount(1, $cart->lines());',
  },
  'QCR-A003/locator': {
    fix: 'Check what the element shows or does, for example isDisplayed() or getText(). findElement() never returns null: it throws when the element is missing.',
    bad: "$this->assertNotNull($this->driver->findElement(WebDriverBy::id('checkout')));",
    good: "$this->assertTrue($this->driver->findElement(WebDriverBy::id('checkout'))->isDisplayed());",
  },
  'QCR-A003/count': {
    bad: '$this->assertGreaterThanOrEqual(0, count($rows));',
    good: '$this->assertCount(3, $rows);',
  },
  'QCR-A003/collection': {
    fix: 'Check the value itself. An array that is written out with items is always truthy.',
    bad: '$this->assertTrue([$cart->total(), 42]);',
    good: '$this->assertSame(42, $cart->total());',
  },
  'QCR-A004': {
    fix: 'Check outside the if or the loop, or first check that there is something to loop over, for example with assertNotEmpty() or assertCount().',
    bad: "foreach ($this->getJson('/api/products')->json('data') as $product) {\n    $this->assertGreaterThan(0, $product['price']);\n}",
    good: "$products = $this->getJson('/api/products')->json('data');\n$this->assertCount(3, $products);\n$this->assertContainsOnly('int', array_column($products, 'price'));",
  },
  'QCR-W001': {
    fix: 'Wait for a condition instead: $driver->wait(10)->until(...) in php-webdriver, waitFor() or waitForText() in Dusk and Panther, or an injected clock for time-based code. For timing failures that come and go, see qa-core-flaky.',
    bad: "$this->driver->findElement(WebDriverBy::id('add-to-cart-sauce-labs-backpack'))->click();\nsleep(3);",
    good: "$this->driver->findElement(WebDriverBy::id('add-to-cart-sauce-labs-backpack'))->click();\n$this->driver->wait(10)->until(WebDriverExpectedCondition::elementTextIs(WebDriverBy::className('shopping_cart_badge'), '1'));\n$browser->waitForText('Products');",
  },
  'QCR-W001/implicit': {
    bad: '$this->driver->manage()->timeouts()->implicitlyWait(30);',
    good: "$this->driver->wait(10)->until(WebDriverExpectedCondition::visibilityOfElementLocated(WebDriverBy::id('checkout')));",
  },
  'QCR-S001/xpath': {
    bad: "$this->driver->findElement(WebDriverBy::xpath('//div[3]/div[2]/button[2]'))->click();",
    good: "$this->driver->findElement(WebDriverBy::cssSelector('[data-test=\"add-to-cart-sauce-labs-backpack\"]'))->click();",
  },
  'QCR-S001/position': {
    bad: "$browser->click('#app > div > div:nth-child(2) > button');",
    good: "$browser->click('@add-to-cart');",
  },
  'QCR-S001/generated': {
    bad: "$this->driver->findElement(WebDriverBy::className('css-1q2w3e4'))->click();",
    good: "$this->driver->findElement(WebDriverBy::cssSelector('[data-test=\"checkout\"]'))->click();",
  },
  'QCR-S001/deep': {
    bad: "$crawler->filter('main > div > ul > li > span > a')->click();",
    good: "$client->clickLink('Sauce Labs Backpack');",
  },
  'QCR-S001/pick': {
    bad: "$this->driver->findElements(WebDriverBy::className('inventory_item_name'))[2]->click();",
    good: "$this->driver->findElement(WebDriverBy::linkText('Sauce Labs Bolt T-Shirt'))->click();",
  },
  'QCR-E001': {
    fix: 'Take the assertion out of the try block, or throw the error again in the catch. In PHPUnit a failed assertion throws AssertionFailedError, which is an Exception, so catch (Exception), catch (RuntimeException) and catch (Throwable) hide it.',
    bad: "try {\n    $this->assertSame('$32.39', $total->getText());\n} catch (\\Exception $e) {\n    error_log($e->getMessage());\n}",
    good: "$this->assertSame('$32.39', $total->getText());",
  },
  'QCR-F002': {
    fix: 'Run the test again, or delete it. To skip only where it cannot run, put markTestSkipped() under a condition, or use #[RequiresPhpExtension(...)] or #[RequiresOperatingSystemFamily(...)].',
    bad: "public function testRejectsAnEmptyPassword(): void\n{\n    $this->markTestSkipped('flaky');\n}",
    good: "#[RequiresOperatingSystemFamily('Linux')]\npublic function testUploadsAFile(): void\n{\n    // ...\n}",
  },
  'QCR-D001': {
    fix: 'Delete the copy, or turn the copies into one test with a data provider: #[DataProvider(\'users\')], or #[TestWith([...])] for a few cases.',
    bad: "public function testLoginWorks(): void { $this->logIn('standard_user'); $this->assertOnInventory(); }\npublic function testLoginWorksAgain(): void { $this->logIn('standard_user'); $this->assertOnInventory(); }",
    good: "#[TestWith(['standard_user'])]\n#[TestWith(['performance_glitch_user'])]\npublic function testLoginWorks(string $user): void { $this->logIn($user); $this->assertOnInventory(); }",
  },
  'QCR-N001': {
    bad: "public function testAppliesTenPercent(): void { $this->assertSame(90, $this->discounts->apply(100, 'SAVE10')); }\npublic function testAppliesTwentyPercent(): void { $this->assertSame(80, $this->discounts->apply(100, 'SAVE20')); }",
    good: "public function testRejectsAnUnknownCode(): void\n{\n    $this->expectException(InvalidCoupon::class);\n    $this->discounts->apply(100, 'NOPE');\n}",
  },
  'QCR-M001/subject': {
    bad: "$service = $this->createMock(DiscountService::class);\n$service->method('apply')->willReturn(90);",
    good: "$coupons = $this->createMock(CouponRepository::class);\n$service = new DiscountService($coupons);",
  },
  'QCR-M001/stubbed': {
    bad: "$this->users->method('find')->willReturn(new User(3, 'kim'));\n$this->assertSame('kim', $this->users->find(3)->name());",
    good: "$this->users->method('find')->willReturn(new User(3, 'kim'));\n$this->assertSame('kim', $this->service->displayName(3));",
  },
  'QCR-M001/calls-only': {
    bad: "$this->mailer->expects($this->once())->method('send');\n$this->service->register('ada@example.test');",
    good: "$this->mailer->expects($this->once())->method('send');\n$user = $this->service->register('ada@example.test');\n$this->assertFalse($user->isActive());",
  },
  'QCR-M001/everything': {
    bad: "$this->createMock(Cart::class);\n$this->createMock(TaxTable::class);\n$this->createMock(Clock::class);",
    good: '$taxes = $this->createMock(TaxTable::class);\n$cart = new Cart($taxes, new FixedClock(\'2026-01-01\'));',
  },
  'QCR-M001/network': {
    bad: "Http::fake();\n$this->get('/products')->assertSee('Sauce Labs Backpack');",
    good: "Http::fake(['api.example.test/recommendations' => Http::response(['backpack'])]);\n$this->get('/products')->assertSee('Sauce Labs Backpack');",
  },
  'QCR-P001': {
    bad: '$this->assertMatchesSnapshot($renderer->text($order));',
    good: "$text = $renderer->text($order);\n$this->assertStringContainsString('Total: $32.39', $text);\n$this->assertMatchesSnapshot($text);",
  },
  'QCR-P001/visual': {
    bad: '$this->assertMatchesImageSnapshot($screenshot);',
    good: "$this->assertSame('Products', $this->driver->findElement(WebDriverBy::className('title'))->getText());\n$this->assertMatchesImageSnapshot($screenshot);",
  },
  'QCR-C001/handle': {
    fix: 'Quit the driver in the test, in tearDown() or tearDownAfterClass(), or in a finally block. A Panther client made with createPantherClient() is closed for you.',
    bad: "$driver = RemoteWebDriver::create($host, DesiredCapabilities::firefox());\n$driver->get('https://www.saucedemo.com');",
    good: "$driver = RemoteWebDriver::create($host, DesiredCapabilities::firefox());\ntry {\n    $driver->get('https://www.saucedemo.com');\n} finally {\n    $driver->quit();\n}",
  },
  'QCR-C001/env': {
    fix: 'Put the variable back in tearDown(): putenv(\'NAME\') takes it out, unset($_ENV[\'NAME\']) removes it from $_ENV.',
    bad: "putenv('SHOP_BETA_PRICING=1');",
    good: "protected function tearDown(): void\n{\n    putenv('SHOP_BETA_PRICING');\n}",
  },
  'QCR-C001/global': {
    fix: 'Take the handler back with restore_error_handler() or restore_exception_handler(), in the test or in tearDown().',
    bad: 'set_error_handler(fn () => true);',
    good: "set_error_handler(fn () => true);\ntry {\n    $this->assertSame('ok', $parser->parse($input));\n} finally {\n    restore_error_handler();\n}",
  },
  'QCR-C001/data': {
    fix: 'Delete what the test made, or let the database be reset after each test, for example with the RefreshDatabase or DatabaseTransactions trait in Laravel.',
    bad: "$this->postJson('/api/orders', ['sku' => 'sauce-labs-backpack'])->assertCreated();",
    good: "use RefreshDatabase;\n\npublic function test_creates_an_order(): void\n{\n    $this->postJson('/api/orders', ['sku' => 'sauce-labs-backpack'])->assertCreated();\n}",
  },
  'QCR-X002': {
    bad: '// qa-core-review-disable-next-line QCR-W001\nusleep(500000);',
    good: '// qa-core-review-disable-next-line QCR-W001 -- the animation has no event to wait for\nusleep(500000);',
  },
};

const KOTLIN: Readonly<Record<string, Partial<Example> & { fix?: string }>> = {
  'QCR-A001': {
    bad: '@Test\nfun `user can log in`() {\n    driver.get("https://www.saucedemo.com")\n    driver.findElement(By.id("login-button")).click()\n}',
    good: '@Test\nfun `user can log in`() {\n    driver.get("https://www.saucedemo.com")\n    driver.findElement(By.id("login-button")).click()\n    assertEquals("Products", driver.findElement(By.className("title")).text)\n}',
  },
  'QCR-A002': {
    bad: 'assertTrue(true)\ncart.total shouldBe cart.total',
    good: 'cart.items shouldContain item\ncart.total shouldBe 29.99',
  },
  'QCR-A003/incomplete': {
    fix: 'Finish the assertion: call a check on assertThat(...), such as isEqualTo(...), or use a Kotest matcher such as shouldBe.',
    bad: 'assertThat(cart.total)',
    good: 'assertThat(cart.total).isEqualTo(29.99)',
  },
  'QCR-A003/unreachable': {
    fix: 'Take out the return, throw or fail(...) before the assertion, such as a fail(...) left over from a test that was not written yet.',
    bad: 'cart.add("apple")\nfail("not written yet")\ncart.items shouldHaveSize 1',
    good: 'cart.add("apple")\ncart.items shouldHaveSize 1',
  },
  'QCR-A003/locator': {
    fix: 'Check what the element shows or does, for example isDisplayed or its text. findElement never gives null: it throws when the element is missing.',
    bad: 'assertNotNull(driver.findElement(By.id("checkout")))',
    good: 'driver.findElement(By.id("checkout")).isDisplayed shouldBe true',
  },
  'QCR-A003/count': {
    bad: 'rows.size shouldBeGreaterThanOrEqual 0\nassertTrue(rows.size >= 0)',
    good: 'rows shouldHaveSize 3',
  },
  'QCR-A003/mock': {
    fix: 'Name the call you expect inside verify { }, or after verify(mock) with Mockito: verify { mailer.send(any()) }.',
    bad: 'verify(mailer)',
    good: 'verify { mailer.send("ana", "receipt") }',
  },
  'QCR-A004': {
    bad: 'api.items().forEach { item ->\n    item.price shouldBeGreaterThan 0.0\n}',
    good: 'val items = api.items()\nitems.shouldNotBeEmpty()\nitems.forEach { item -> item.price shouldBeGreaterThan 0.0 }',
  },
  'QCR-W001': {
    fix: 'Wait for a condition instead: WebDriverWait(driver, timeout).until(...) in Selenium, eventually { } in Kotest, or a suspend call that returns when the work is done. In runTest { }, delay(...) uses virtual time and does not wait. For timing failures that come and go, see qa-core-flaky.',
    bad: 'driver.findElement(By.id("add-to-cart-sauce-labs-backpack")).click()\nThread.sleep(3000)\ndriver.findElement(By.className("shopping_cart_badge")).text shouldBe "1"',
    good: 'driver.findElement(By.id("add-to-cart-sauce-labs-backpack")).click()\nWebDriverWait(driver, Duration.ofSeconds(10))\n    .until(ExpectedConditions.textToBe(By.className("shopping_cart_badge"), "1"))',
  },
  'QCR-W001/implicit': {
    bad: 'driver.manage().timeouts().implicitlyWait(Duration.ofSeconds(30))',
    good: 'WebDriverWait(driver, Duration.ofSeconds(10))\n    .until(ExpectedConditions.visibilityOfElementLocated(By.className("shopping_cart_badge")))',
  },
  'QCR-S001/xpath': {
    bad: 'driver.findElement(By.xpath("//div[2]/div[1]/div/form/input[3]")).click()',
    good: 'driver.findElement(By.id("login-button")).click()',
  },
  'QCR-S001/position': {
    bad: 'driver.findElement(By.cssSelector("ul.inventory_list > li:nth-child(3) button")).click()',
    good: 'driver.findElement(By.cssSelector("[data-test=\'add-to-cart-sauce-labs-bolt-t-shirt\']")).click()',
  },
  'QCR-S001/generated': {
    bad: 'driver.findElement(By.cssSelector(".css-1x2y3z4")).click()',
    good: 'driver.findElement(By.cssSelector("[data-test=\'checkout\']")).click()',
  },
  'QCR-S001/deep': {
    bad: 'driver.findElement(By.cssSelector("#root > div > div > main > section > button")).click()',
    good: 'driver.findElement(By.id("checkout")).click()',
  },
  'QCR-S001/pick': {
    bad: 'driver.findElements(By.className("inventory_item"))[2].click()',
    good: 'driver.findElement(By.cssSelector("[data-test=\'add-to-cart-sauce-labs-bolt-t-shirt\']")).click()',
  },
  'QCR-E001': {
    fix: 'Take the assertion out of the try block or runCatching { }, or throw the error again. catch (e: Exception) does not catch a failed assertion (it is an Error), but Throwable, Error and runCatching do. To go on after a failed check, use assertSoftly { } or assertAll(...).',
    bad: 'runCatching {\n    cart.total shouldBe 32.39\n}',
    good: 'cart.total shouldBe 32.39',
  },
  'QCR-F001': {
    fix: 'Take the focus off before you commit: fit, ftest and fdescribe are it, test and describe again, and a name loses its f: prefix.',
    bad: 'fit("adds an item") {\n    cart.add("apple")\n    cart.items shouldHaveSize 1\n}',
    good: 'it("adds an item") {\n    cart.add("apple")\n    cart.items shouldHaveSize 1\n}',
  },
  'QCR-F002': {
    fix: 'Turn the test back on, or delete it. If it has to wait, say why, with the ticket that tracks it: @Disabled("SHOP-123: the coupon service is down"), or .config(enabledIf = { ... }) for a condition.',
    bad: '@Disabled\n@Test\nfun `applies a coupon`() {\n    assertEquals(9.0, cart.apply("SAVE10"), 0.001)\n}',
    good: '@Test\nfun `applies a coupon`() {\n    assertEquals(9.0, cart.apply("SAVE10"), 0.001)\n}',
  },
  'QCR-D001': {
    fix: 'Delete the copy, or change it so that it checks another case. For the same steps with other data, write one @ParameterizedTest, or use withData in Kotest.',
    bad: 'test("adds an apple") {\n    cart.add("apple")\n    cart.items shouldHaveSize 1\n}\n\ntest("adds a pear") {\n    cart.add("apple")\n    cart.items shouldHaveSize 1\n}',
    good: 'context("adds an item") {\n    withData("apple", "pear") { name ->\n        cart.add(name)\n        cart.items shouldHaveSize 1\n    }\n}',
  },
  'QCR-D001/title': {
    bad: 'test("adds an item") { ... }\ntest("adds an item") { ... }',
    good: 'test("adds an apple") { ... }\ntest("adds a pear") { ... }',
  },
  'QCR-N001': {
    bad: 'test("adds an item") { ... }\ntest("totals the cart") { ... }',
    good: 'test("adds an item") { ... }\ntest("rejects a negative quantity") {\n    shouldThrow<IllegalArgumentException> { cart.add("apple", -1) }\n}',
  },
  'QCR-M001/subject': {
    fix: 'Mock what the class under test depends on, not the class itself. Make the real object with its constructor, or with @InjectMockKs.',
    bad: 'val prices = mockk<Prices>()\nevery { prices.of("apple") } returns 99\nprices.of("apple") shouldBe 99',
    good: 'val table = mockk<PriceTable>()\nevery { table.lookup("apple") } returns 99\nPrices(table).of("apple") shouldBe 99',
  },
  'QCR-M001/stubbed': {
    fix: 'Call the real code and check what it returns. Give fixed replies only to the things it depends on.',
    bad: 'every { gateway.fee("4111") } returns 30\ngateway.fee("4111") shouldBe 30',
    good: 'every { gateway.fee("4111") } returns 30\ncheckout.total(cart, "4111") shouldBe 1030',
  },
  'QCR-M001/calls-only': {
    bad: 'checkout.pay(cart, "4111")\nverify { mailer.send("ana", "receipt") }',
    good: 'val receipt = checkout.pay(cart, "4111")\nreceipt.status shouldBe "paid"\nverify { mailer.send("ana", "receipt") }',
  },
  'QCR-C001/spy': {
    fix: 'Undo the static or object mock after the test: unmockkStatic(...) or unmockkAll() in an @AfterEach method or an afterTest { } hook.',
    bad: 'mockkStatic(Clock::class)\nevery { Clock.now() } returns NOON',
    good: '@AfterEach\nfun undoMocks() {\n    unmockkAll()\n}',
  },
  'QCR-C001/env': {
    fix: 'Clear the property, or set it back to its old value, in an @AfterEach method or an afterTest { } hook. Those also run when the test fails.',
    bad: 'test("uses euros") {\n    System.setProperty("shop.currency", "EUR")\n    Prices.currency() shouldBe "EUR"\n}',
    good: 'afterTest {\n    System.clearProperty("shop.currency")\n}\n\ntest("uses euros") {\n    System.setProperty("shop.currency", "EUR")\n    Prices.currency() shouldBe "EUR"\n}',
  },
  'QCR-C001/handle': {
    fix: 'Quit or close it in an @AfterEach method or an afterTest { } or afterSpec { } hook, or use it inside .use { }, so that it is closed when the test fails too.',
    bad: '@Test\nfun `shows the login page`() {\n    val driver = ChromeDriver()\n    driver.get("https://www.saucedemo.com")\n    assertEquals("Swag Labs", driver.title)\n}',
    good: 'private lateinit var driver: WebDriver\n\n@BeforeEach\nfun start() {\n    driver = ChromeDriver()\n}\n\n@AfterEach\nfun stop() {\n    driver.quit()\n}',
  },
  'QCR-C001/data': {
    bad: 'given().body(order).post("/orders").then().statusCode(201)',
    good: 'val id: String = given().body(order).post("/orders").then().statusCode(201).extract().path("id")\ngiven().delete("/orders/$id").then().statusCode(204)',
  },
  'QCR-X002': {
    bad: '// qa-core-review-disable-next-line QCR-W001\nThread.sleep(500)',
    good: '// qa-core-review-disable-next-line QCR-W001 -- the animation has no event to wait for\nThread.sleep(500)',
  },
};

/** Gherkin wording: the checks are in the step definitions, and the tags switch scenarios on and off. */
const GHERKIN: Readonly<Record<string, Partial<Example> & { fix?: string }>> = {
  'QCR-A001': {
    fix: 'End the scenario with a Then step whose step definition checks the outcome, such as the page the user lands on or the text shown. A step definition that only clicks, reads a value or logs checks nothing.',
    bad: 'Scenario: User logs out\n  When I log in as the standard user\n  And I log out',
    good: 'Scenario: User logs out\n  When I log in as the standard user\n  And I log out\n  Then I see the login page',
  },
  'QCR-F001': {
    fix: 'Remove the @only or @focus tag before you merge, so that every scenario runs.',
    bad: '@only\nScenario: Standard user logs in',
    good: 'Scenario: Standard user logs in',
  },
  'QCR-F002': {
    fix: 'Remove the @skip, @ignore, @wip or @fixme tag, or delete the scenario. For a pending step, write the step definition. Keep switched-off scenarios in a tracked list, not in the suite.',
    bad: '@skip\nScenario: Pay with a saved card',
    good: 'Scenario: Pay with a saved card',
  },
  'QCR-F002/expected-failure': {
    bad: '@fail\nScenario: Problem user sees the right images',
    good: '@fail @issue-142\nScenario: Problem user sees the right images',
  },
  'QCR-D001': {
    fix: 'Delete the copy, or make it test another case. For the same steps with other data, use a Scenario Outline with Examples.',
    bad: 'Scenario: Add the backpack\n  When I add "Sauce Labs Backpack" to the cart\n  Then the cart badge shows 1\n\nScenario: Add one product\n  When I add "Sauce Labs Backpack" to the cart\n  Then the cart badge shows 1',
    good: 'Scenario Outline: Add one product\n  When I add "<product>" to the cart\n  Then the cart badge shows 1\n\n  Examples:\n    | product               |\n    | Sauce Labs Backpack   |\n    | Sauce Labs Bike Light |',
  },
  'QCR-D001/title': {
    bad: 'Scenario: Add to cart\n  ...\nScenario: Add to cart\n  ...',
    good: 'Scenario: Add one product to the cart\n  ...\nScenario: Add two products to the cart\n  ...',
  },
  'QCR-N001': {
    bad: 'Scenario: Standard user logs in\n  When I log in as "standard_user"\n  Then I see the products page',
    good: 'Scenario: Standard user logs in\n  When I log in as "standard_user"\n  Then I see the products page\n\nScenario: Locked user is rejected\n  When I log in as "locked_out_user"\n  Then I see the error "Sorry, this user has been locked out."',
  },
  'QCR-G001': {
    bad: 'Then I should see the inventory',
    good: 'Then the inventory page is shown',
  },
  'QCR-X002': {
    bad: '# qa-core-review-disable-next-line QCR-G001\nThen the order is paid',
    good: '# qa-core-review-disable-next-line QCR-G001 -- the payment steps are in the payments repository\nThen the order is paid',
  },
};

const K6: Readonly<Record<string, Partial<Example> & { fix?: string }>> = {
  'QCR-A001': {
    fix: 'Check each response with check(), and give the run thresholds, so that errors and slow answers fail it.',
    bad: "export default function () {\n  http.get('https://api.example.test/products');\n  sleep(1);\n}",
    good: "export default function () {\n  const res = http.get('https://api.example.test/products');\n  check(res, { 'products status is 200': (r) => r.status === 200 });\n  sleep(1);\n}",
  },
  'QCR-A002': {
    fix: 'Make the predicate read the response: its status, its body or its timings.',
    bad: "check(res, { 'search answered': () => true });\ncheck(res, { 'status is 200': (r) => r.status = 200 });",
    good: "check(res, { 'search answered': (r) => r.status === 200 });\ncheck(res, { 'has results': (r) => r.json('results').length > 0 });",
  },
  'QCR-A003/unreachable': {
    bad: "return;\ncheck(res, { 'signed out': (r) => r.status === 204 });",
    good: "check(res, { 'signed out': (r) => r.status === 204 });\nreturn;",
  },
  'QCR-A003/unawaited': {
    fix: "k6's check() does not wait for a promise, and a promise is always truthy. Use the check() of jslib k6-utils and await it.",
    bad: "check(page, { 'title shown': (p) => p.locator('.title').isVisible() });",
    good: "import { check } from 'https://jslib.k6.io/k6-utils/1.5.0/index.js';\nawait check(page.locator('.title'), { 'title shown': async (l) => await l.isVisible() });",
  },
  'QCR-A003/locator': {
    fix: 'Check what the element shows, and await it: a locator object is always there.',
    bad: "await check(page, { 'cart has the item': (p) => p.locator('.inventory_item_name') });",
    good: "await check(page.locator('.inventory_item_name'), { 'cart has the item': async (l) => (await l.textContent()) === 'Sauce Labs Backpack' });",
  },
  'QCR-A003/present': {
    fix: 'k6 gives every request a response with a status, even when the connection fails. Check the status code or the body.',
    bad: "check(res, { 'response received': (r) => r });\ncheck(res, { 'has a status': (r) => r.status !== undefined });",
    good: "check(res, { 'status is 200': (r) => r.status === 200 });",
  },
  'QCR-A003/count': {
    bad: "check(res, { 'has results': (r) => r.json('results').length >= 0 });",
    good: "check(res, { 'has results': (r) => r.json('results').length > 0 });",
  },
  'QCR-A004': {
    fix: 'Check the response without a condition around the check. The status check fails when the request fails.',
    bad: "if (res.status === 200) {\n  check(res, { 'new token': (r) => r.json('token') !== '' });\n}",
    good: "check(res, {\n  'refresh is 200': (r) => r.status === 200,\n  'new token': (r) => r.status === 200 && r.json('token') !== '',\n});",
  },
  'QCR-W001': {
    fix: "Wait for what the next step needs, such as page.waitForSelector(), locator.waitFor() or page.waitForNavigation(). sleep() between iterations is think time and is not reported.",
    bad: 'await page.waitForTimeout(2000);',
    good: "await page.locator('.inventory_list').waitFor();",
  },
  'QCR-S001/xpath': {
    bad: "await page.locator('//div[@class=\"inventory_list\"]/div[3]//button').click();",
    good: "await page.locator('[data-test=\"add-to-cart-sauce-labs-backpack\"]').click();",
  },
  'QCR-D001': {
    fix: 'Delete the copy, or point both scenarios at one function with exec and set them apart with tags.',
    bad: "export function home() { check(http.get(BASE_URL), { 'home is 200': (r) => r.status === 200 }); }\nexport function homeAgain() { check(http.get(BASE_URL), { 'home is 200': (r) => r.status === 200 }); }",
    good: "scenarios: {\n  home: { executor: 'constant-vus', exec: 'home', vus: 5, duration: '1m' },\n  home_peak: { executor: 'constant-vus', exec: 'home', vus: 50, duration: '1m', startTime: '1m' },\n}",
  },
  'QCR-K001': {
    bad: "export const options = { vus: 50, duration: '10m' };",
    good: "export const options = {\n  vus: 50,\n  duration: '10m',\n  thresholds: {\n    http_req_failed: ['rate<0.01'],\n    http_req_duration: ['p(95)<500'],\n  },\n};",
  },
  'QCR-X002': {
    bad: '// qa-core-review-disable-next-line QCR-K001\nexport default function () {',
    good: '// qa-core-review-disable-next-line QCR-K001 -- thresholds come from config/thresholds.json with --config\nexport default function () {',
  },
};

const RA = (name: string, pattern: string): string => `<ResponseAssertion guiclass="AssertionGui" testclass="ResponseAssertion" testname="${name}">\n  <collectionProp name="Asserion.test_strings">\n    <stringProp name="49586">${pattern}</stringProp>\n  </collectionProp>\n  <stringProp name="Assertion.test_field">Assertion.response_code</stringProp>\n  <intProp name="Assertion.test_type">8</intProp>\n</ResponseAssertion>`;
const JMETER: Readonly<Record<string, Partial<Example> & { fix?: string }>> = {
  'QCR-A001': {
    fix: 'Add a Response Assertion on the status code, and a JSON or Response Assertion on the body, under the sampler or the thread group. A disabled assertion checks nothing.',
    bad: '<HTTPSamplerProxy guiclass="HttpTestSampleGui" testclass="HTTPSamplerProxy" testname="GET /products">\n  <stringProp name="HTTPSampler.path">/products</stringProp>\n</HTTPSamplerProxy>\n<hashTree/>',
    good: `<HTTPSamplerProxy guiclass="HttpTestSampleGui" testclass="HTTPSamplerProxy" testname="GET /products">\n  <stringProp name="HTTPSampler.path">/products</stringProp>\n</HTTPSamplerProxy>\n<hashTree>\n  ${RA('Status is 200', '200').split('\n').join('\n  ')}\n  <hashTree/>\n</hashTree>`,
  },
  'QCR-A003/incomplete': {
    fix: 'Give the Response Assertion a pattern, and make a JSR223 or BeanShell assertion mark the failure: AssertionResult.setFailure(true) in JSR223, Failure = true in BeanShell.',
    bad: '<JSR223Assertion guiclass="TestBeanGUI" testclass="JSR223Assertion" testname="Log the capture">\n  <stringProp name="script">log.info(\'capture answered \' + prev.getResponseCode())</stringProp>\n</JSR223Assertion>',
    good: '<JSR223Assertion guiclass="TestBeanGUI" testclass="JSR223Assertion" testname="Capture is 201">\n  <stringProp name="script">if (prev.getResponseCode() != \'201\') {\n    AssertionResult.setFailure(true)\n    AssertionResult.setFailureMessage(\'capture answered \' + prev.getResponseCode())\n}</stringProp>\n</JSR223Assertion>',
  },
  'QCR-A003/unreachable': {
    fix: 'Move the check before the Flow Control Action that stops the thread, or put the action under an If Controller.',
    bad: '<TestAction guiclass="TestActionGui" testclass="TestAction" testname="Stop this thread">\n  <intProp name="ActionProcessor.action">0</intProp>\n</TestAction>\n<hashTree/>\n<HTTPSamplerProxy guiclass="HttpTestSampleGui" testclass="HTTPSamplerProxy" testname="GET /orders/{id}">',
    good: '<HTTPSamplerProxy guiclass="HttpTestSampleGui" testclass="HTTPSamplerProxy" testname="GET /orders/{id}">\n...\n<TestAction guiclass="TestActionGui" testclass="TestAction" testname="Stop this thread">\n  <intProp name="ActionProcessor.action">0</intProp>\n</TestAction>',
  },
  'QCR-A003/count': {
    fix: 'A size is never below zero. Compare it with a size the body must have, such as greater than 100 bytes.',
    bad: '<stringProp name="SizeAssertion.size">0</stringProp>\n<intProp name="SizeAssertion.operator">5</intProp>',
    good: '<stringProp name="SizeAssertion.size">100</stringProp>\n<intProp name="SizeAssertion.operator">3</intProp>',
  },
  'QCR-A004': {
    fix: 'Put an assertion where it always runs: under the sampler before the If, While or ForEach Controller, or under the thread group.',
    bad: '<IfController guiclass="IfControllerPanel" testclass="IfController" testname="Only on the report run">\n  <stringProp name="IfController.condition">${__P(report,false)}</stringProp>\n</IfController>',
    good: '<HTTPSamplerProxy guiclass="HttpTestSampleGui" testclass="HTTPSamplerProxy" testname="GET /warehouses/report">\n  <stringProp name="HTTPSampler.path">/warehouses/report</stringProp>\n</HTTPSamplerProxy>',
  },
  'QCR-F002': {
    fix: 'Enable the thread group again, or delete it. If it must stay off for a while, say why in its Comments field.',
    bad: '<ThreadGroup guiclass="ThreadGroupGui" testclass="ThreadGroup" testname="Monthly report" enabled="false">',
    good: '<ThreadGroup guiclass="ThreadGroupGui" testclass="ThreadGroup" testname="Monthly report">',
  },
  'QCR-D001': {
    fix: 'Delete the copy, or keep one thread group and change its number of threads. Two groups with the same samplers and settings measure the same thing twice.',
    bad: '<ThreadGroup guiclass="ThreadGroupGui" testclass="ThreadGroup" testname="Browse catalog">\n<ThreadGroup guiclass="ThreadGroupGui" testclass="ThreadGroup" testname="Browse catalog - copy">',
    good: '<ThreadGroup guiclass="ThreadGroupGui" testclass="ThreadGroup" testname="Browse catalog">\n  <intProp name="ThreadGroup.num_threads">50</intProp>',
  },
  'QCR-K001': {
    fix: 'Add a Duration Assertion with the response time the system must meet, or an AutoStop listener with an error rate, so that a slow or failing run fails.',
    bad: '<ThreadGroup guiclass="ThreadGroupGui" testclass="ThreadGroup" testname="Log in">\n  <intProp name="ThreadGroup.num_threads">200</intProp>\n</ThreadGroup>',
    good: '<DurationAssertion guiclass="DurationAssertionGui" testclass="DurationAssertion" testname="Login under 800 ms">\n  <stringProp name="DurationAssertion.duration">800</stringProp>\n</DurationAssertion>',
  },
};

/** Postman wording: checks are pm.test blocks with pm.expect or pm.response.to, in a request's Tests script. */
const POSTMAN: Readonly<Record<string, Partial<Example> & { fix?: string }>> = {
  'QCR-A001': {
    fix: 'Add a Tests script to the request with a pm.test that checks the response: its status, and a value in the body. A collection or folder test script counts for every request below it.',
    bad: '// Tests tab: empty, or\npm.environment.set("orderId", pm.response.json().id);',
    good: 'pm.test("Order is created", function () {\n    pm.response.to.have.status(201);\n    pm.expect(pm.response.json().status).to.eql("PENDING");\n});\npm.environment.set("orderId", pm.response.json().id);',
  },
  'QCR-A002': {
    bad: 'pm.test("Price is updated", function () {\n    pm.expect(true).to.be.true;\n    pm.expect(json.price).to.eql(json.price);\n});\ntests["Updated"] = true;',
    good: 'pm.test("Price is updated", function () {\n    pm.expect(pm.response.json().price).to.eql(24.99);\n});',
  },
  'QCR-A003/incomplete': {
    fix: 'End the chain with a check, such as .eql(...), .to.have.status(...) or .to.be.true, and put at least one check in every pm.test. A pm.test that only logs always passes.',
    bad: 'pm.test("Name is updated", function () {\n    pm.expect(pm.response.json().name).to.be;\n});\npm.test("User has an email", function () {\n    console.log(pm.response.json());\n});',
    good: 'pm.test("Name is updated", function () {\n    pm.expect(pm.response.json().name).to.eql("Ada Lovelace");\n});\npm.test("User has an email", function () {\n    pm.expect(pm.response.json().email).to.match(/@/);\n});',
  },
  'QCR-A003/unreachable': {
    fix: 'Move the check before the return or pm.expect.fail, or remove the early exit.',
    bad: 'return;\npm.response.to.have.status(200);',
    good: 'pm.response.to.have.status(200);',
  },
  'QCR-A003/count': {
    bad: 'pm.expect(users.length).to.be.at.least(0);',
    good: 'pm.expect(users).to.have.lengthOf(3);',
  },
  'QCR-A004': {
    fix: 'Check the length of the list before the loop, and check outside the if. A check in a pm.sendRequest or setTimeout callback may run after the request is reported, or not at all.',
    bad: 'pm.response.json().items.forEach((item) => {\n    pm.expect(item.price).to.be.above(0);\n});',
    good: 'const items = pm.response.json().items;\npm.expect(items).to.have.lengthOf(3);\nitems.forEach((item) => pm.expect(item.price).to.be.above(0));',
  },
  'QCR-W001': {
    fix: 'Do not wait a fixed time in a script. Poll with postman.setNextRequest and a retry count until the state is ready, or let Newman space requests with --delay-request.',
    bad: 'setTimeout(function () {}, 3000);',
    good: 'if (pm.response.json().state !== "DONE" && Number(pm.environment.get("tries")) < 10) {\n    pm.environment.set("tries", Number(pm.environment.get("tries")) + 1);\n    postman.setNextRequest(pm.info.requestName);\n}',
  },
  'QCR-E001': {
    fix: 'Take the check out of the try block, or fail in the catch with pm.expect.fail(e.message). A catch that only logs lets the request pass.',
    bad: 'try {\n    pm.response.to.have.status(404);\n} catch (e) {\n    console.log(e.message);\n}',
    good: 'pm.test("User is deleted", function () {\n    pm.response.to.have.status(404);\n});',
  },
  'QCR-F002': {
    fix: 'Remove pm.execution.skipRequest() or pm.test.skip, or skip only when a condition holds and write the reason in the condition.',
    bad: 'pm.execution.skipRequest();',
    good: 'if (pm.environment.get("env") === "production") {\n    pm.execution.skipRequest();\n}',
  },
  'QCR-D001': {
    fix: 'Delete the copy, or make it test another case. To run one request with many inputs, use a data file with newman run -d.',
    bad: '"name": "Search by name"\n"name": "Search by name (copy)"   // same request, same Tests script',
    good: '"name": "Search by name"\n"name": "Search with no hits"   // q=zzz, checks that hits is empty',
  },
  'QCR-D001/title': {
    bad: '"name": "Get product"\n"name": "Get product"',
    good: '"name": "Get product"\n"name": "Get unknown product"',
  },
  'QCR-N001': {
    bad: 'Products\n  List products       pm.response.to.have.status(200);\n  Get product by id   pm.response.to.have.status(200);',
    good: 'Products\n  List products         pm.response.to.have.status(200);\n  Get unknown product   pm.response.to.have.status(404);',
  },
};

/** Every key with its texts in every language that has them. */
export const FIX_TEXT: Readonly<Record<string, Entry>> = Object.fromEntries(Object.entries(BASE).map(([key, entry]) => {
  const fixes: Partial<Record<Family, string>> = {};
  const examples = { ...entry.examples };
  for (const [family, table] of [['python', PYTHON], ['java', JAVA], ['robot', ROBOT], ['go', GO], ['ruby', RUBY], ['csharp', CSHARP], ['php', PHP], ['kotlin', KOTLIN], ['gherkin', GHERKIN], ['postman', POSTMAN], ['k6', K6], ['jmeter', JMETER]] as const) {
    const { fix, ...example } = table[key] ?? {};
    if (fix) fixes[family] = fix;
    if ('bad' in example) examples[family] = example as Example;
  }
  return [key, { ...entry, ...(Object.keys(fixes).length > 0 ? { fixes } : {}), examples }];
}));

/** Words of a rule message that another language names differently. */
const TERMS: Readonly<Record<string, Partial<Record<Family, string>>>> = {
  'catch block': { python: 'except block', robot: 'error handling' },
  // A Robot check is a keyword with arguments: one that is not finished lacks its expected value.
  'no matcher is called': { robot: 'the keyword has no expected value', postman: 'the chain ends before a check, or the pm.test has no check in it', jmeter: 'it has no pattern and nothing marks a failure' },
  // `System.setProperty` changes a system property, which is what a Java test uses where others use the environment.
  'environment variable': { java: 'system property', kotlin: 'system property' },
  // `mockStatic(Clock.class)` is what stays in place in Java, where Python has a patch.
  patch: { java: 'static mock', kotlin: 'static mock' },
};

/** The word a message uses in a file of this language: `catch block` is `except block` in Python. */
export function termFor(term: string, language: Where): string {
  return TERMS[term]?.[familyOf(language)] ?? term;
}

const inLanguage = (entry: Entry, language: Where): { fix: string; example: Example | null } => {
  const family = familyOf(language);
  return { fix: entry.fixes?.[family] ?? entry.fix, example: entry.examples[family] ?? null };
};

/** The fix and the good example for a finding in a file of this language. */
export function fixFor(key: string, language: Where): { fix: string; goodExample?: string } {
  const { fix, example } = inLanguage(FIX_TEXT[key]!, language);
  return { fix, ...(example ? { goodExample: example.good } : {}) };
}

/** The sub-cases of a rule with their examples in this language, for `explain`. */
export function examplesFor(ruleId: string, language: Where): Array<{ title: string; fix: string; example: Example | null }> {
  return Object.entries(FIX_TEXT).filter(([key]) => key === ruleId || key.startsWith(`${ruleId}/`))
    .map(([, entry]) => ({ title: entry.title, ...inLanguage(entry, language) }));
}
