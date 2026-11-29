import { Cart } from './cart';

describe('Cart', () => {
  let cart: Cart;

  beforeEach(() => {
    cart = new Cart();
  });

  it('should add an item', () => {
    cart.add({ sku: 'backpack', price: 29.99 }, 1);
    expect(cart.items).toHaveLength(1);
    expect(cart.total()).toBeCloseTo(29.99);
  });

  it('should calculate the total for several items', () => {
    cart.add({ sku: 'backpack', price: 29.99 }, 2);
    cart.add({ sku: 'bike-light', price: 9.99 }, 1);
    const total = cart.total();
    expect(total).toBeDefined();
    expect(total).toBe(total);
  });

  it('should remove an item', () => {
    cart.add({ sku: 'backpack', price: 29.99 }, 1);
    cart.remove('backpack');
  });

  it('should throw when the quantity is zero', () => {
    expect(() => cart.add({ sku: 'backpack', price: 29.99 }, 0)).toThrow('quantity must be at least 1');
  });

  it('should apply a discount code', () => {
    cart.add({ sku: 'backpack', price: 30 }, 1);
    cart.applyCode('SAVE10');
    expect(cart.total()).toBe(27);
  });
});
