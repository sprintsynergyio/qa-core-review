import { browser } from 'k6/browser';
import { sleep } from 'k6';
import { check } from 'https://jslib.k6.io/k6-utils/1.5.0/index.js';

export const options = {
  scenarios: {
    inventory: {
      executor: 'per-vu-iterations',
      vus: 1,
      iterations: 5,
      options: { browser: { type: 'chromium' } },
    },
  },
  thresholds: {
    checks: ['rate==1.0'],
    browser_web_vital_fcp: ['p(90)<1800'],
  },
};

export default async function () {
  const context = await browser.newContext();
  const page = await context.newPage();
  try {
    await page.goto('https://www.saucedemo.com/');
    await page.locator('[data-test="username"]').fill('standard_user');
    await page.locator('[data-test="password"]').fill('secret_sauce');
    await page.locator('[data-test="login-button"]').click();
    await page.waitForTimeout(500);
    await check(page, {
      'six products are listed': async (p) => (await p.$$('.inventory_item')).length === 6,
    });
    await page.locator('div.inventory_list > div:nth-child(3) > div.inventory_item_description > div.pricebar > button').click();
    await check(page.locator('.shopping_cart_badge'), {
      'badge shows one': async (badge) => (await badge.textContent()) === '1',
    });
  } finally {
    await page.close();
    await context.close();
  }
  sleep(2);
}
