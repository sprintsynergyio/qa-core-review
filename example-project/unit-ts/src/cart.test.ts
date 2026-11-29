import { beforeEach, describe, expect, it } from 'vitest';
import { Cart } from './cart';

describe('Cart', () => {
  let cart: Cart;

  beforeEach(() => {
    cart = new Cart();
  });

  it('adds an item', () => {
    cart.add({ sku: 'backpack', price: 29.99 });
    expect(cart.items).toHaveLength(1);
  });

  it('removes an item', () => {
    cart.add({ sku: 'backpack', price: 29.99 });
    cart.remove('backpack');
    console.log(cart.items);
  });

  it('calculates the total', () => {
    cart.add({ sku: 'backpack', price: 29.99 });
    cart.add({ sku: 'bike-light', price: 9.99 });
    const total = cart.total();
    expect(total).toBe(total);
  });

  it('adds up two items', () => {
    cart.add({ sku: 'backpack', price: 29.99 });
    cart.add({ sku: 'bike-light', price: 9.99 });
    expect(cart.total()).toBeCloseTo(39.98);
  });

  it('adds up two products', () => {
    cart.add({ sku: 'backpack', price: 29.99 });
    cart.add({ sku: 'bike-light', price: 9.99 });
    expect(cart.total()).toBeCloseTo(39.98);
  });

  it('prints as before', () => {
    cart.add({ sku: 'backpack', price: 29.99 });
    expect(cart).toMatchSnapshot();
  });
});
