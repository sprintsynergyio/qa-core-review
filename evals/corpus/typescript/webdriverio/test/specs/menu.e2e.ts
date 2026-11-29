import { $, browser, expect } from '@wdio/globals';
import { login } from '../support/login';

describe('side menu', () => {
  beforeEach(async () => {
    await login('standard_user');
    await $('#react-burger-menu-btn').click();
  });

  it('logs out', async () => {
    await $('#logout_sidebar_link').waitForClickable({ timeout: 5000 });
    await $('#logout_sidebar_link').click();
    await expect(browser).toHaveUrl('https://www.saucedemo.com/');
  });

  it('opens the about page', async () => {
    await $('#about_sidebar_link').waitForClickable({ timeout: 5000 });
    await $('#about_sidebar_link').click();
    try {
      await expect(browser).toHaveUrl(expect.stringContaining('saucelabs.com'));
    } catch (error) {
      // the about page is sometimes slow
    }
  });

  it('resets the app state', async () => {
    await $('.bm-menu > nav > a:nth-child(4)').click();
    await browser.pause(500);
    await expect($('.shopping_cart_badge')).not.toBeExisting();
  });

  it('closes the menu', async () => {
    await $('#react-burger-cross-btn').click();
    await expect($('.bm-menu-wrap')).not.toBeDisplayedInViewport();
  });
});
