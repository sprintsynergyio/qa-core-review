import { createBdd } from 'playwright-bdd';
import { expect } from '@playwright/test';

const { Given, Then } = createBdd();

Given('the menu is closed', async ({ page }) => {
  await page.goto('https://www.saucedemo.com/inventory.html');
});

Then('the menu has {int} links', async ({ page }, count: number) => {
  await expect(page.locator('.bm-item')).toHaveCount(count);
});

export class MenuPage {
  @Given('I open the menu')
  async open() {
    await this.page.locator('#react-burger-menu-btn').click();
  }

  constructor(private readonly page: import('@playwright/test').Page) {}
}
