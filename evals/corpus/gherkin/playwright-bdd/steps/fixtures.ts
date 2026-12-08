import { test as base, createBdd } from 'playwright-bdd';
import { expect, type Page } from '@playwright/test';

class ShopPage {
  constructor(private readonly page: Page) {}

  async signIn(user: string, password = 'secret_sauce'): Promise<void> {
    await this.page.goto('/');
    await this.page.locator('[data-test="username"]').fill(user);
    await this.page.locator('[data-test="password"]').fill(password);
    await this.page.locator('[data-test="login-button"]').click();
  }

  async expectInventory(): Promise<void> {
    await expect(this.page.locator('[data-test="title"]')).toHaveText('Products');
  }
}

export const test = base.extend<{ shop: ShopPage }>({
  shop: async ({ page }, use) => {
    await use(new ShopPage(page));
  },
});

export const { Given, When, Then } = createBdd(test);
