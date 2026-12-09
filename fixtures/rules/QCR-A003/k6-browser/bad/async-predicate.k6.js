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
  check(page, { 'title is right': async (p) => (await p.title()) === 'Swag Labs' }); // expect: QCR-A003
  checkAsync(page, { 'logo text': async (p) => (await p.locator('.login_logo').textContent()) === 'Swag Labs' }); // expect: QCR-A003
  await page.close();
}
