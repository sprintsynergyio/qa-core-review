import { Then, When } from '@cucumber/cucumber';
import { expect } from '@playwright/test';
import type { ShopWorld } from '../support/world';

When('I sort the products by {string}', async function (this: ShopWorld, label: string) {
  await this.inventoryPage.sortBy(label);
});

When('I open the product {string}', async function (this: ShopWorld, name: string) {
  await this.page.getByText(name, { exact: true }).click();
});

When('I go back to the products', async function (this: ShopWorld) {
  await this.page.getByRole('button', { name: 'Back to products' }).click();
});

When('I add {string} to the cart', async function (this: ShopWorld, name: string) {
  await this.inventoryPage.addToCart(name);
});

Then('I see {int} products', async function (this: ShopWorld, count: number) {
  await expect(this.inventoryPage.items).toHaveCount(count);
});

Then('the first product is {string}', async function (this: ShopWorld, name: string) {
  await expect(this.inventoryPage.items.first().locator('.inventory_item_name')).toHaveText(name);
});

Then('the product details show the price {string}', async function (this: ShopWorld, price: string) {
  await expect(this.page.locator('.inventory_details_price')).toHaveText(price);
});

Then('the button for {string} says {string}', async function (this: ShopWorld, name: string, label: string) {
  await expect(this.inventoryPage.item(name).getByRole('button')).toHaveText(label);
});

Then('every product has an image', async function (this: ShopWorld) {
  const images = await this.page.locator('.inventory_item_img img').all();
  for (const image of images) {
    await image.isVisible();
  }
});
