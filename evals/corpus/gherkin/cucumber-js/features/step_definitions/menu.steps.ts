import { Then, When } from '@cucumber/cucumber';
import { expect } from '@playwright/test';
import type { ShopWorld } from '../support/world';

When('I open the menu', async function (this: ShopWorld) {
  await this.page.getByRole('button', { name: 'Open Menu' }).click();
});

When('I close the menu', async function (this: ShopWorld) {
  await this.page.getByRole('button', { name: 'Close Menu' }).click();
});

When(/^I click "([^"]*)" in the menu$/, async function (this: ShopWorld, link: string) {
  await this.page.locator('.bm-item-list').getByText(link, { exact: true }).click();
});

Then(/^the menu is (open|closed)$/, async function (this: ShopWorld, state: string) {
  const menu = this.page.locator('.bm-menu-wrap');
  if (state === 'open') {
    await expect(menu).toBeVisible();
  } else {
    await expect(menu).toBeHidden();
  }
});

Then('the page URL contains {string}', async function (this: ShopWorld, part: string) {
  expect(this.page.url()).toContain(part);
});
