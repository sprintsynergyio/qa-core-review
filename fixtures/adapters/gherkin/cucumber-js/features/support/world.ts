import { setWorldConstructor, World } from '@cucumber/cucumber';
import { expect, type Page } from '@playwright/test';

export class ShopWorld extends World {
  page!: Page;

  async expectTitle(title: string): Promise<void> {
    await expect(this.page.locator('.title')).toHaveText(title);
  }
}

setWorldConstructor(ShopWorld);
