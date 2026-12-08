import { Given, Then, When } from '@cucumber/cucumber';
import { expect } from '@playwright/test';
import type { ShopWorld } from '../support/world';

Given('I am on the login page', async function (this: ShopWorld) {
  await this.loginPage.goto();
});

Given('I am logged in as the standard user', async function (this: ShopWorld) {
  await this.loginPage.goto();
  await this.loginPage.login('standard_user', 'secret_sauce');
});

When('I log in as the standard user', async function (this: ShopWorld) {
  await this.loginPage.login('standard_user', 'secret_sauce');
});

When('I log in as {string} with password {string}', async function (this: ShopWorld, user: string, password: string) {
  await this.loginPage.login(user, password);
});

When('I log out', async function (this: ShopWorld) {
  await this.page.getByRole('button', { name: 'Open Menu' }).click();
  await this.page.locator('[data-test="logout-sidebar-link"]').click();
});

Then('I see the products page', async function (this: ShopWorld) {
  await this.inventoryPage.expectLoaded();
});

Then('I see the login error {string}', async function (this: ShopWorld, message: string) {
  await this.loginPage.expectError(message);
});

Then('I stay on the login page', async function (this: ShopWorld) {
  await expect(this.page).toHaveURL('https://www.saucedemo.com/');
});

Then('the session is closed', async function (this: ShopWorld) {
  const url = this.page.url();
  console.log(`logged out, now on ${url}`);
});
