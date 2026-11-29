import { test, expect } from '@playwright/test';
import { loginAs } from './support/session';

test.beforeEach(async ({ page }) => {
  await loginAs(page, 'standard_user');
});

test('add backpack to cart', async ({ page }) => {
  await page.locator('[data-test="add-to-cart-sauce-labs-backpack"]').click();
  const badge = await page.locator('.shopping_cart_badge').textContent();
  console.log('Cart badge shows:', badge);
});

test('remove backpack from cart', async ({ page }) => {
  await page.locator('[data-test="add-to-cart-sauce-labs-backpack"]').click();
  await page.locator('[data-test="remove-sauce-labs-backpack"]').click();
  await expect(page.locator('.shopping_cart_badge')).toHaveCount(0);
});

test('cart shows the added item', async ({ page }) => {
  await page.locator('[data-test="add-to-cart-sauce-labs-bike-light"]').click();
  await page.locator('.shopping_cart_link').click();
  await expect(page.locator('.cart_item')).toHaveCount(1);
  await expect(page.locator('.inventory_item_name')).toHaveText('Sauce Labs Bike Light');
});

test('cart displays the item that was added', async ({ page }) => {
  await page.locator('[data-test="add-to-cart-sauce-labs-bike-light"]').click();
  await page.locator('.shopping_cart_link').click();
  await expect(page.locator('.cart_item')).toHaveCount(1);
  await expect(page.locator('.inventory_item_name')).toHaveText('Sauce Labs Bike Light');
});
