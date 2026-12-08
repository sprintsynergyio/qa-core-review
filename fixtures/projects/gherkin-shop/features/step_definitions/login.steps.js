const { Given, Then } = require('@cucumber/cucumber');
const { expect } = require('@playwright/test');

Given('I am on the login page', async function () {
  await this.page.goto('https://www.saucedemo.com/');
});

Then('I see the products', async function () {
  await expect(this.page.locator('.title')).toHaveText('Products');
});
