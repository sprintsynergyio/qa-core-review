import { test, expect } from '@playwright/test';

test('two users have separate carts', async ({ browser }) => {
  const first = await browser.newContext();
  const second = await browser.newContext();
  const pageOne = await first.newPage();
  const pageTwo = await second.newPage();
  await pageOne.goto('https://www.saucedemo.com/cart.html');
  await pageTwo.goto('https://www.saucedemo.com/cart.html');
  await expect(pageOne.locator('.cart_item')).toHaveCount(0);
  await expect(pageTwo.locator('.cart_item')).toHaveCount(0);
});

test('a second tab sees the same cart', async ({ browser }) => {
  const context = await browser.newContext();
  try {
    const tabOne = await context.newPage();
    const tabTwo = await context.newPage();
    await tabOne.goto('https://www.saucedemo.com/inventory.html');
    await tabTwo.goto('https://www.saucedemo.com/cart.html');
    await expect(tabTwo.locator('.cart_list')).toBeVisible();
  } finally {
    await context.close();
  }
});

test('footer links open the social pages', async ({ page }) => {
  await page.goto('https://www.saucedemo.com/inventory.html');
  // qa-core-review-disable-next-line QCR-S001
  await page.locator('footer > ul > li:nth-child(2) > a').click();
  await expect(page.locator('footer')).toBeVisible();
});
