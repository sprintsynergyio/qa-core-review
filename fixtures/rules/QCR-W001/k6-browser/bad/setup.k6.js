import { browser } from 'k6/browser';
import { check, sleep } from 'k6';
import { check as checkAsync } from 'https://jslib.k6.io/k6-utils/1.5.0/index.js';

export const options = {
  scenarios: { ui: { executor: 'shared-iterations', options: { browser: { type: 'chromium' } } } },
  thresholds: { checks: ['rate==1.0'] },
};

export async function setup() {
  const page = await browser.newPage();
  await page.goto('https://www.saucedemo.com/');
  await page.waitForTimeout(1000); // expect: QCR-W001
  await page.close();
}

export default async function () {
  const page = await browser.newPage();
  await page.goto('https://www.saucedemo.com/');
  await checkAsync(page.locator('.login_logo'), { 'logo shown': async (l) => await l.isVisible() });
  await page.close();
}
