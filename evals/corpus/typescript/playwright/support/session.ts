import { expect, type Page } from '@playwright/test';

export async function loginAs(page: Page, user: string): Promise<void> {
  await page.goto('https://www.saucedemo.com/');
  await page.getByPlaceholder('Username').fill(user);
  await page.getByPlaceholder('Password').fill('secret_sauce');
  await page.getByRole('button', { name: 'Login' }).click();
}

export async function expectCartCount(page: Page, count: number): Promise<void> {
  await expect(page.locator('.shopping_cart_badge')).toHaveText(String(count));
}
