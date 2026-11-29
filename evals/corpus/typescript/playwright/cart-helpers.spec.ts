import { test, expect } from '@playwright/test';
import { expectCartCount, loginAs } from './support/session';

const PRODUCTS = ['sauce-labs-backpack', 'sauce-labs-bike-light', 'sauce-labs-bolt-t-shirt'];

test.describe('cart counter', () => {
  test.beforeEach(async ({ page }) => {
    await loginAs(page, 'standard_user');
  });

  test('counts every product that is added', async ({ page }) => {
    for (const product of PRODUCTS) {
      await page.locator(`[data-test="add-to-cart-${product}"]`).click();
    }
    await expectCartCount(page, PRODUCTS.length);
  });

  for (const product of PRODUCTS) {
    test(`shows a remove button after adding ${product}`, async ({ page }) => {
      await page.locator(`[data-test="add-to-cart-${product}"]`).click();
      await expect(page.locator(`[data-test="remove-${product}"]`)).toBeVisible();
    });
  }

  test('keeps the cart after a reload', async ({ page, browserName }) => {
    test.skip(browserName === 'webkit', 'local storage is cleared on reload in this WebKit build');
    await page.locator('[data-test="add-to-cart-sauce-labs-backpack"]').click();
    await page.reload();
    await expectCartCount(page, 1);
  });

  test('fails loudly when the badge is wrong', async ({ page }) => {
    await page.locator('[data-test="add-to-cart-sauce-labs-backpack"]').click();
    try {
      await expectCartCount(page, 1);
    } catch (error) {
      await page.screenshot({ path: 'test-results/cart-badge.png' });
      throw error;
    }
  });
});
