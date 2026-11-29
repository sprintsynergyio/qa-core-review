import { test, expect } from '@playwright/test';
import { loginAs } from './support/session';

test.describe('inventory', () => {
  test.beforeEach(async ({ page }) => {
    await loginAs(page, 'standard_user');
  });

  test('displays the product list', async ({ page }) => {
    const items = page.locator('.inventory_item');
    expect(items).toBeTruthy();
  });

  test('adds the first product to the cart', async ({ page }) => {
    await page.locator('#inventory_container > div > div:nth-child(1) > div.inventory_item_description > div.pricebar > button').click();
    await expect(page.locator('.shopping_cart_badge')).toHaveText('1');
  });

  test('opens the product details page', async ({ page }) => {
    await page.locator('//div[@class="inventory_list"]/div[2]/div[2]/div[1]/a').click();
    await expect(page.locator('.inventory_details_name')).toBeVisible();
  });

  test('sorts products by price low to high', async ({ page }) => {
    await page.locator('[data-test="product-sort-container"]').selectOption('lohi');
    const prices = await page.locator('.inventory_item_price').allTextContents();
    const values = prices.map((price) => Number(price.replace('$', '')));
    expect(values).toEqual([...values].sort((a, b) => a - b));
    expect(values[0]).toBe(7.99);
  });
});
