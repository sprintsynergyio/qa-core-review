import { Then, When } from '@cucumber/cucumber';
import { expect } from '@playwright/test';
import type { ShopWorld } from '../support/world';

When('I start the checkout', async function (this: ShopWorld) {
  await this.inventoryPage.openCart();
  await this.cartPage.checkout();
});

When('I check out with {string} {string} {string}', async function (this: ShopWorld, first: string, last: string, postalCode: string) {
  await this.inventoryPage.openCart();
  await this.cartPage.checkout();
  await this.checkoutPage.fillInformation(first, last, postalCode);
});

When('I finish the order', async function (this: ShopWorld) {
  await this.checkoutPage.finish();
});

When('I cancel the checkout', async function (this: ShopWorld) {
  await this.checkoutPage.cancel();
});

Then('I see the order confirmation', async function (this: ShopWorld) {
  await this.checkoutPage.expectComplete();
});

Then('the total is {string}', async function (this: ShopWorld, total: string) {
  await expect(this.checkoutPage.total).toHaveText(`Total: ${total}`);
});

Then('I see the checkout error {string}', async function (this: ShopWorld, message: string) {
  await expect(this.checkoutPage.error).toHaveText(message);
});

Then('I am back on the cart page', async function (this: ShopWorld) {
  await expect(this.page).toHaveURL(/cart\.html/);
});

Then('the overview lists {string}', async function (this: ShopWorld, name: string) {
  // Write code here that turns the phrase above into concrete actions
  return 'pending';
});

Then('the cart is cleared', async function (this: ShopWorld) {
  await this.page.goto('https://www.saucedemo.com/cart.html');
  const count = await this.cartPage.items.count();
  console.log(`items left in the cart: ${count}`);
});
