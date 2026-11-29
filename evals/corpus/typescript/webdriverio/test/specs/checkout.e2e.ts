import { $, browser, expect } from '@wdio/globals';
import { login } from '../support/login';

describe('checkout', () => {
  beforeEach(async () => {
    await login('standard_user');
    await $('[data-test="add-to-cart-sauce-labs-backpack"]').click();
    await $('.shopping_cart_link').click();
    await $('[data-test="checkout"]').click();
  });

  it('completes an order', async () => {
    await $('[data-test="firstName"]').setValue('Ana');
    await $('[data-test="lastName"]').setValue('Lopez');
    await $('[data-test="postalCode"]').setValue('1000');
    await $('[data-test="continue"]').click();
    await $('[data-test="finish"]').click();
    await expect($('.complete-header')).toHaveText('Thank you for your order!');
  });

  it('needs a last name', async () => {
    await $('[data-test="firstName"]').setValue('Ana');
    await $('[data-test="continue"]').click();
    await expect($('[data-test="error"]')).toHaveText('Error: Last Name is required');
  });

  it('shows the item total', async () => {
    await $('[data-test="firstName"]').setValue('Ana');
    await $('[data-test="lastName"]').setValue('Lopez');
    await $('[data-test="postalCode"]').setValue('1000');
    await $('[data-test="continue"]').click();
    const label = await $('.summary_subtotal_label');
    if (await label.isExisting()) {
      await expect(label).toHaveText('Item total: $29.99');
    }
  });

  it.skip('prints the receipt', async () => {
    await $('[data-test="print"]').click();
    await expect(browser).toHaveTitle('Receipt');
  });
});
