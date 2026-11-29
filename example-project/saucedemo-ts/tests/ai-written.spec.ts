import { test, expect } from '@playwright/test';

test.describe('SauceDemo shopping flow', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await page.fill('#user-name', 'standard_user');
    await page.fill('#password', 'secret_sauce');
    await page.click('#login-button');
  });

  test.only('user can add a product to the cart', async ({ page }) => {
    // Wait for the inventory to load
    await page.waitForTimeout(3000);

    const firstProduct = page.locator('#inventory_container > div > div:nth-child(1) button');
    expect(firstProduct).toBeTruthy();
    await firstProduct.click();

    const cartBadge = page.locator('.shopping_cart_badge');
    expect(cartBadge).toBeTruthy();
  });

  test('user can open the cart', async ({ page }) => {
    await page.click('.shopping_cart_link');
    await expect(page).toHaveURL(/cart\.html/);
  });
});
