import { And, But, defineStep, Given, Step, Then, When } from '@cucumber/cucumber';
import { expect } from '@playwright/test';
import type { ShopWorld } from '../support/world';

Given('I am on the shop', async function (this: ShopWorld) {
  await this.page.goto('https://www.saucedemo.com/');
});

When('I log in as {word}', async function (this: ShopWorld, user: string) {
  await this.page.locator('#user-name').fill(user);
  await this.page.locator('#login-button').click();
});

Then('I see the {string} page', async function (this: ShopWorld, title: string) {
  await this.expectTitle(title);
});

When('I add {int} item(s) to the cart', async function (this: ShopWorld, count: number) {
  for (let i = 0; i < count; i += 1) await this.page.locator('.btn_inventory').nth(i).click();
});

Then('the badge shows {int}', async function (this: ShopWorld, count: number) {
  await expect(this.page.locator('.shopping_cart_badge')).toHaveText(String(count));
});

And('I open the cart/basket', async function (this: ShopWorld) {
  await this.page.locator('.shopping_cart_link').click();
});

But('the total is not {float}', async function (this: ShopWorld, total: number) {
  await expect(this.page.locator('.summary_total_label')).not.toHaveText(`Total: $${total}`);
});

Step('I wait for {}', async function (this: ShopWorld, what: string) {
  console.log(`waiting for ${what}`);
});

defineStep(/^I read the message (\w+)$/i, async function (this: ShopWorld, name: string) {
  return 'pending';
});

When('the API answers:', async function (this: ShopWorld, body: string) {
  console.log(body);
});

When('I fill in the form:', async function (this: ShopWorld) {
  await this.page.locator('#first-name').fill('Ada');
});

When('I press \\{enter\\} in the \\(search\\) box', async function (this: ShopWorld) {
  await this.page.keyboard.press('Enter');
});
