import { browser } from 'k6/browser';
import { check, sleep } from 'k6';

export const options = {
  scenarios: {
    ui: {
      executor: 'shared-iterations',
      vus: 2,
      iterations: 10,
      options: { browser: { type: 'chromium' } },
    },
  },
  thresholds: {
    checks: ['rate==1.0'],
    browser_web_vital_lcp: ['p(75)<2500'],
  },
};

export default async function () {
  const page = await browser.newPage();
  try {
    await page.goto('https://www.saucedemo.com/');
    await page.locator('#user-name').type('standard_user');
    await page.locator('#password').type('secret_sauce');
    await Promise.all([page.waitForNavigation(), page.locator('#login-button').click()]);
    await page.waitForTimeout(2000);

    check(page, {
      'inventory title is shown': (p) => p.locator('.title').isVisible(),
    });
    await page.locator('//div[@class="inventory_list"]/div[3]//button').click();
    const badge = await page.locator('.shopping_cart_badge').textContent();
    check(badge, { 'cart badge shows one item': (text) => text === '1' });
  } finally {
    await page.close();
  }
  sleep(1);
}
