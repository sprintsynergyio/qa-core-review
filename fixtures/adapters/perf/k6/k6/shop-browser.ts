import { browser } from 'k6/browser';
import { check as checkAsync } from 'https://jslib.k6.io/k6-utils/1.5.0/index.js';
import { check, sleep } from 'k6';

export const options = {
  scenarios: {
    ui: { executor: 'shared-iterations', options: { browser: { type: 'chromium' } } },
  },
};

export default async function () {
  const page = await browser.newPage();
  try {
    await page.goto('https://www.saucedemo.com/');
    await page.fill('#user-name', 'standard_user');
    await page.type('[data-test="password"]', 'secret_sauce');
    await page.click('//input[@id="login-button"]');
    await page.waitForNavigation();
    await page.waitForLoadState('networkidle');
    await page.waitForFunction(() => document.title !== '');
    await page.waitForSelector('.inventory_list');
    const title = page.locator('.title');
    await title.waitFor();
    await page.waitForTimeout(1000);
    await page.check('#accept-terms');
    await page.hover('.inventory_item:nth-child(2)');
    const text = await page.textContent('.title');
    const visible = await page.isVisible('.shopping_cart_link');
    const rows = await page.$$('.inventory_item');
    const badge = await page.$('.shopping_cart_badge');
    check(page, {
      'title shown': (p) => p.locator('.title').isVisible(),
      'cart hidden': (p) => p.locator('.cart').isHidden(),
      'terms checked': (p) => p.locator('#accept-terms').isChecked(),
      'button enabled': (p) => p.locator('#checkout').isEnabled(),
      'name text': (p) => p.locator('.name').textContent(),
      'price text': (p) => p.locator('.price').innerText(),
      'zip value': (p) => p.locator('#zip').inputValue(),
      'link target': (p) => p.locator('a.help').getAttribute('href'),
      'page title': (p) => p.title(),
      'async title': async (p) => (await p.title()) === 'Swag Labs',
    });
    check(title, { 'title locator': (l) => l });
    await checkAsync(page.locator('.title'), { 'products title': async (l) => (await l.textContent()) === 'Products' });
    checkAsync(page, { 'not awaited': async (p) => (await p.title()) === 'Swag Labs' });
    check([text, visible, rows.length, badge], { 'read the page': (values) => values.length === 4 });
  } finally {
    await page.close();
  }
  sleep(1);
}
