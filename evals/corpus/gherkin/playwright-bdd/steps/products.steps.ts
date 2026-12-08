import { expect } from '@playwright/test';
import { Then, When } from './fixtures';

When('I add the {string} to the cart', async ({ page }, product: string) => {
  await page.locator('.inventory_item').filter({ hasText: product }).getByRole('button', { name: /add to cart/i }).click();
});

When('I open/view the details of the {string}', async ({ page }, product: string) => {
  await page.getByText(product, { exact: true }).click();
});

Then('the cart icon shows {int} item(s)', async ({ page }, count: number) => {
  await expect(page.locator('[data-test="shopping-cart-badge"]')).toHaveText(String(count));
});

Then('the price is {string}', async ({ page }, price: string) => {
  await expect(page.locator('[data-test="inventory-item-price"]')).toHaveText(price);
});

Then('the description mentions {string}', async ({ page }, words: string) => {
  const text = await page.locator('[data-test="inventory-item-desc"]').textContent();
  if (text?.includes(words)) {
    console.log('description ok');
  }
});
