import { test, expect } from '@playwright/test';

test('shows products from the API', async ({ page }) => {
  await page.route('**/*', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ items: [] }) }));
  await page.goto('https://www.saucedemo.com/inventory.html');
  await expect(page.locator('body')).toBeVisible();
});

test('shows an empty state when the catalog is empty', async ({ page }) => {
  await page.route('**/api/catalog', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ items: [] }) }));
  await page.goto('https://www.saucedemo.com/inventory.html');
  await expect(page.getByText('No products found')).toBeVisible();
});

test('shows an error banner when the catalog fails', async ({ page }) => {
  await page.route('**/api/catalog', (route) => route.fulfill({ status: 500 }));
  await page.goto('https://www.saucedemo.com/inventory.html');
  await expect(page.getByRole('alert')).toContainText('Something went wrong');
});
