import { browser } from 'k6/browser';
import { check, sleep } from 'k6';
import { check as checkAsync } from 'https://jslib.k6.io/k6-utils/1.5.0/index.js';

export const options = {
  scenarios: { ui: { executor: 'shared-iterations', options: { browser: { type: 'chromium' } } } },
  thresholds: { checks: ['rate==1.0'] },
};

export default async function () {
  const page = await browser.newPage();
  await page.goto('https://www.saucedemo.com/');
  await page.locator('[data-test="username"]').fill('standard_user');
  await page.waitForTimeout(500); // expect: QCR-W001
  await page.locator('[data-test="password"]').fill('secret_sauce');
  await page.locator('[data-test="login-button"]').click();
  await page.waitForTimeout(3000); // expect: QCR-W001
  await checkAsync(page.locator('.title'), { 'products shown': async (l) => (await l.textContent()) === 'Products' });
  await page.close();
}
