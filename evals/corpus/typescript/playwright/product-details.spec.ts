import { test, expect } from '@playwright/test';
import { loginAs } from './support/session';

test.describe('product details', () => {
  test.beforeEach(async ({ page }) => {
    await loginAs(page, 'standard_user');
    await page.getByText('Sauce Labs Backpack').click();
  });

  test.only('shows name and price', async ({ page }) => {
    await expect(page.locator('.inventory_details_name')).toHaveText('Sauce Labs Backpack');
    await expect(page.locator('.inventory_details_price')).toHaveText('$29.99');
  });

  test.skip('shows the product image', async ({ page }) => {
    await expect(page.locator('.inventory_details_img')).toHaveAttribute('src', /backpack/);
  });

  test('matches the layout', async ({ page }) => {
    await expect(page).toHaveScreenshot('product-details.png');
  });

  test('goes back to the product list', async ({ page }) => {
    await page.locator('[data-test="back-to-products"]').click();
    await expect(page).toHaveURL(/inventory\.html/);
  });
});
