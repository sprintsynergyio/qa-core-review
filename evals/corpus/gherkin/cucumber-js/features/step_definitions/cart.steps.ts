import { DataTable, Given, Then, When } from '@cucumber/cucumber';
import { expect } from '@playwright/test';
import type { ShopWorld } from '../support/world';

Given('I have {string} in the cart', async function (this: ShopWorld, name: string) {
  await this.inventoryPage.addToCart(name);
});

When('I add the following products to the cart:', async function (this: ShopWorld, table: DataTable) {
  for (const [name] of table.raw()) {
    await this.inventoryPage.addToCart(name);
  }
});

When('I open the cart', async function (this: ShopWorld) {
  await this.inventoryPage.openCart();
});

When('I remove {string} from the cart', async function (this: ShopWorld, name: string) {
  await this.cartPage.remove(name);
});

When('I continue shopping', async function (this: ShopWorld) {
  await this.cartPage.continueShopping();
});

Then('the cart badge shows {int}', async function (this: ShopWorld, count: number) {
  await this.inventoryPage.expectBadge(count);
});

Then('the cart badge is not shown', async function (this: ShopWorld) {
  await expect(this.inventoryPage.cartBadge).toBeHidden();
});

Then('the cart contains:', async function (this: ShopWorld, table: DataTable) {
  await this.cartPage.expectItems(table.raw().map(([name]) => name));
});

Then('the cart is empty', async function (this: ShopWorld) {
  await expect(this.cartPage.items).toHaveCount(0);
});

Then('the cart still has the item', async function (this: ShopWorld) {
  await this.page.reload();
  await this.inventoryPage.openCart();
});
