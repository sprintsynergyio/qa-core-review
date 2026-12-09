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
  const button = page.locator('#login-button');
  await checkAsync(page, { 'form shown': (p) => p.locator('#user-name') }); // expect: QCR-A003
  check(button, { 'button there': (b) => b }); // expect: QCR-A003
  await page.close();
}
