import { browser } from 'k6/browser';
import { check, sleep } from 'k6';
import { check as checkAsync } from 'https://jslib.k6.io/k6-utils/1.5.0/index.js';

export const options = {
  scenarios: { ui: { executor: 'shared-iterations', options: { browser: { type: 'chromium' } } } },
  thresholds: { checks: ['rate==1.0'] },
};

export default async function () {
  const page = await browser.newPage();
  await page.goto('https://www.saucedemo.com/inventory.html');
  await page.click('div.inventory_list > div:nth-child(3) > div.pricebar > button'); // expect: QCR-S001
  await checkAsync(page.locator('.shopping_cart_badge'), { 'one in cart': async (l) => (await l.textContent()) === '1' });
  await page.close();
}
