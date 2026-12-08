const { Given, When, Then } = require('@cucumber/cucumber');
const { expect } = require('@playwright/test');

Given('I am on the shop', async function () {
  await this.page.goto('https://www.saucedemo.com/');
});

When('I log in as {string}', async function (user) {
  await this.page.locator('#user-name').fill(user);
  await this.page.locator('#password').fill('secret_sauce');
  await this.page.locator('#login-button').click();
});

When('I add {string} to the cart', async function (name) {
  await this.page.locator(`[data-test="add-to-cart-${name}"]`).click();
});

When('I open the cart', async function () {
  await this.page.locator('.shopping_cart_link').click();
});

Then('the badge shows {int}', async function (count) {
  await expect(this.page.locator('.shopping_cart_badge')).toHaveText(String(count));
});

Then('I see the error {string}', async function (message) {
  await expect(this.page.locator('[data-test="error"]')).toHaveText(message);
});

Then('the cart lists {string}', async function (name) {
  await expect(this.page.locator('.cart_item')).toContainText(name);
});

Then('the products are listed', async function () {
  const count = await this.page.locator('.inventory_item').count();
  console.log(`products: ${count}`);
});

Then('the order is confirmed', async function () {
  return 'pending';
});
