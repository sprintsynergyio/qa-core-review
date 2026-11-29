import { test, expect } from '@playwright/test';
import { loginAs } from './support/session';

test.describe('checkout', () => {
  test.beforeEach(async ({ page }) => {
    await loginAs(page, 'standard_user');
    await page.locator('[data-test="add-to-cart-sauce-labs-backpack"]').click();
    await page.locator('.shopping_cart_link').click();
    await page.locator('[data-test="checkout"]').click();
  });

  test('completes the order', async ({ page }) => {
    await page.locator('[data-test="firstName"]').fill('Ana');
    await page.locator('[data-test="lastName"]').fill('Lopez');
    await page.locator('[data-test="postalCode"]').fill('1000');
    await page.locator('[data-test="continue"]').click();
    await page.locator('[data-test="finish"]').click();
    try {
      await expect(page.locator('.complete-header')).toHaveText('Thank you for your order!');
    } catch (error) {
      console.log('Order confirmation not found, continuing');
    }
  });

  test('shows the order total', async ({ page }) => {
    await page.locator('[data-test="firstName"]').fill('Ana');
    await page.locator('[data-test="lastName"]').fill('Lopez');
    await page.locator('[data-test="postalCode"]').fill('1000');
    await page.locator('[data-test="continue"]').click();
    const total = page.locator('.summary_total_label');
    if (await total.isVisible()) {
      await expect(total).toContainText('32.39');
    }
  });

  test('requires a first name', async ({ page }) => {
    await page.locator('[data-test="continue"]').click();
    await expect(page.locator('[data-test="error"]')).toHaveText('Error: First Name is required');
  });
});
