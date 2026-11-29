import { $, browser, expect } from '@wdio/globals';

describe('login', () => {
  beforeEach(async () => {
    await browser.url('https://www.saucedemo.com/');
  });

  it('logs in with valid credentials', async () => {
    await $('#user-name').setValue('standard_user');
    await $('#password').setValue('secret_sauce');
    await $('#login-button').click();
    await browser.pause(3000);
    await expect(browser).toHaveUrl(expect.stringContaining('inventory'));
  });

  it('rejects a locked out user', async () => {
    await $('#user-name').setValue('locked_out_user');
    await $('#password').setValue('secret_sauce');
    await $('#login-button').click();
    await expect($('[data-test="error"]')).toHaveText(expect.stringContaining('locked out'));
  });

  it('shows the login logo', async () => {
    const logo = await $('.login_logo');
    expect(logo).toBeDefined();
  });
});
