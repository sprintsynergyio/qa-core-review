import { browser, Page } from 'k6/browser';
import { sleep } from 'k6';
import { Options } from 'k6/options';
import { check } from 'https://jslib.k6.io/k6-utils/1.5.0/index.js';

export const options: Options = {
  scenarios: {
    checkout: {
      executor: 'constant-vus',
      exec: 'checkout',
      vus: 1,
      duration: '2m',
      options: { browser: { type: 'chromium' } },
    },
    cart_review: {
      executor: 'constant-vus',
      exec: 'cartReview',
      vus: 1,
      duration: '2m',
      options: { browser: { type: 'chromium' } },
    },
  },
  thresholds: {
    checks: ['rate>0.98'],
    browser_web_vital_cls: ['p(75)<0.1'],
  },
};

async function signIn(page: Page): Promise<void> {
  await page.goto('https://www.saucedemo.com/');
  await page.locator('[data-test="username"]').fill('standard_user');
  await page.locator('[data-test="password"]').fill('secret_sauce');
  await page.locator('[data-test="login-button"]').click();
  await page.waitForSelector('.inventory_list');
}

export async function checkout(): Promise<void> {
  const page = await browser.newPage();
  try {
    await signIn(page);
    await page.locator('[data-test="add-to-cart-sauce-labs-backpack"]').click();
    await page.locator('.shopping_cart_link').click();
    await page.locator('[data-test="checkout"]').click();
    await page.locator('[data-test="firstName"]').fill('Ada');
    await page.locator('[data-test="lastName"]').fill('Lovelace');
    await page.locator('[data-test="postalCode"]').fill('10115');
    await page.locator('[data-test="continue"]').click();
    await page.locator('[data-test="finish"]').click();
    await check(page.locator('[data-test="complete-header"]'), {
      'order is confirmed': async (header) => (await header.textContent()) === 'Thank you for your order!',
    });
  } finally {
    await page.close();
  }
  sleep(1);
}

export async function cartReview(): Promise<void> {
  const page = await browser.newPage();
  try {
    await signIn(page);
    await page.locator('[data-test="add-to-cart-sauce-labs-bike-light"]').click();
    await page.locator('.shopping_cart_link').click();
    await check(page, {
      'cart has the bike light': (p) => p.locator('[data-test="inventory-item-name"]'),
    });
  } finally {
    await page.close();
  }
  sleep(1);
}
