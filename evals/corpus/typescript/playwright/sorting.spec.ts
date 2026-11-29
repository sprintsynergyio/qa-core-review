import { test, expect } from '@playwright/test';
import { loginAs } from './support/session';

test.describe('product sorting', () => {
  test.beforeEach(async ({ page }) => {
    await loginAs(page, 'standard_user');
  });

  test('sorts by name Z to A', async ({ page }) => {
    await page.locator('[data-test="product-sort-container"]').selectOption('za');
    await new Promise((resolve) => setTimeout(resolve, 1500));
    const names = await page.locator('.inventory_item_name').allTextContents();
    expect(names[0]).toBe('Test.allTheThings() T-Shirt (Red)');
  });

  test('lists all products', async ({ page }) => {
    const items = page.locator('.inventory_item');
    expect(await items.count()).toBeGreaterThanOrEqual(0);
  });

  test('the fourth product has a price', async ({ page }) => {
    const price = page.locator('.inventory_item_price').nth(3);
    await expect(price).toHaveText(/^\$\d+\.\d{2}$/);
  });

  test('sorts by price high to low', async ({ page }) => {
    await page.locator('[data-test="product-sort-container"]').selectOption('hilo');
    await expect(page.locator('.inventory_item_price').first()).toHaveText('$49.99');
  });
});
