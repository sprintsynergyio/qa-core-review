// The new steps, in JavaScript. The Ruby steps are moved here one file at a time.
const { Given, When, Then } = require('@cucumber/cucumber');
const { expect } = require('@playwright/test');

Given('I am signed in', async function () {
  await this.page.goto('https://www.saucedemo.com/');
  await this.page.locator('#user-name').fill('standard_user');
  await this.page.locator('#password').fill('secret_sauce');
  await this.page.locator('#login-button').click();
});

When('I sort by {string}', async function (label) {
  await this.page.locator('[data-test="product-sort-container"]').selectOption({ label });
});

Then('the first product is {string}', async function (name) {
  await expect(this.page.locator('.inventory_item_name').first()).toHaveText(name);
});

Then('the products are shown', async function () {
  await this.page.locator('.inventory_list').waitFor();
});
