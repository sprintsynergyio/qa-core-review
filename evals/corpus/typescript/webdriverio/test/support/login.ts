import { $, browser } from '@wdio/globals';

export async function login(user: string): Promise<void> {
  await browser.url('https://www.saucedemo.com/');
  await $('#user-name').setValue(user);
  await $('#password').setValue('secret_sauce');
  await $('#login-button').click();
}
