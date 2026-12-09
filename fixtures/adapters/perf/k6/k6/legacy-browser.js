import { chromium } from 'k6/experimental/browser';
import { check } from 'k6';

export default async function () {
  const browserInstance = chromium.launch();
  const context = browserInstance.newContext();
  const page = context.newPage();
  await page.goto('https://www.saucedemo.com/');
  check(page, { 'login form': (p) => p.locator('#login-button') });
  page.close();
}
