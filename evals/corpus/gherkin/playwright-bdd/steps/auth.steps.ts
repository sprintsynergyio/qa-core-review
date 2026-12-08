import { expect } from '@playwright/test';
import { Given, Then, When } from './fixtures';

Given('I open the store', async ({ page }) => {
  await page.goto('/');
});

When('I sign in as {word}', async ({ shop }, user: string) => {
  await shop.signIn(user);
});

When('I sign in as {word} with the password {string}', async ({ shop }, user: string, password: string) => {
  await shop.signIn(user, password);
});

Then('the inventory is shown', async ({ shop }) => {
  await shop.expectInventory();
});

Then('the sign in fails with {string}', async ({ page }, message: string) => {
  await expect(page.locator('[data-test="error"]')).toContainText(message);
});

Then('the error can be dismissed', async ({ page }) => {
  await page.locator('[data-test="error-button"]').click();
});

When('I reload the page', async ({ page }) => {
  await page.reload();
});

Then('I am signed out', async ({ page }) => {
  await expect(page).toHaveURL('/');
  await expect(page.locator('[data-test="login-button"]')).toBeVisible();
});
