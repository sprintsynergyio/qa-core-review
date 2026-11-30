import { test, expect } from '@playwright/test';

test('adds item to cart', async ({ page }) => {
  await page.goto('https://www.saucedemo.com/inventory.html');
  await page.locator('#add-to-cart-sauce-labs-backpack').click();
  await page.waitForTimeout(3000);
  expect(page.locator('.shopping_cart_badge')).toBeTruthy();
});

test('user can log in', async ({ page }) => {
  await page.goto('https://www.saucedemo.com/');
  await page.locator('div > form > div:nth-child(1) > input').fill('standard_user');
  await page.getByTestId('password').fill('secret_sauce');
  await page.getByTestId('login-button').click();
  await expect(page).toHaveURL(/inventory/);
});

test('opens the cart', async ({ page }) => {
  await page.goto('https://www.saucedemo.com/cart.html');
  await expect(page.getByTestId('title')).toHaveText('Your Cart');
});
