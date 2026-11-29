import { $, $$, browser, expect } from '@wdio/globals';
import { login } from '../support/login';

describe('inventory', () => {
  beforeEach(async () => {
    await login('standard_user');
  });

  it('lists six products', async () => {
    await expect($$('.inventory_item')).toBeElementsArrayOfSize(6);
  });

  it('adds a product to the cart', async () => {
    await $('//*[@id="inventory_container"]/div/div[1]/div[2]/div[2]/button').click();
    await expect($('.shopping_cart_badge')).toHaveText('1');
  });

  it('opens the cart', async () => {
    await $('.shopping_cart_link').click();
    const url = await browser.getUrl();
    console.log('current url', url);
  });

  it('sorts by name', async () => {
    await $('[data-test="product-sort-container"]').selectByAttribute('value', 'za');
    const first = await $('.inventory_item_name');
    await expect(first).toHaveText('Test.allTheThings() T-Shirt (Red)');
  });
});
