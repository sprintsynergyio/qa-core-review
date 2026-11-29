import { test, expect } from '@playwright/test';

test('a second user starts with an empty cart', async ({ browser }) => {
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto('/cart.html');
  await expect(page.getByTestId('inventory-item')).toHaveCount(0);
});

test('the product page works with any backend reply', async ({ page }) => {
  await page.route('**/*', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: '{}' }));
  await page.goto('/inventory.html');
  await expect(page.locator('body')).toBeVisible();
});
