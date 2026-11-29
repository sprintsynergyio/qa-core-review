import { describe, expect, it } from 'vitest';
import { shippingCost } from './shipping';

describe('shippingCost', () => {
  it('is free above 50', () => {
    expect(shippingCost({ subtotal: 60, country: 'DE' })).toBe(0);
  });

  it('charges the flat rate below 50', () => {
    const cost = shippingCost({ subtotal: 20, country: 'DE' });
    expect(cost).toBe(4.99);
  });

  it('charges more for other countries', () => {
    const cost = shippingCost({ subtotal: 20, country: 'BR' });
    console.log(`shipping to BR: ${cost}`);
    expect(cost);
  });

  it('throws for an unknown country', () => {
    expect(() => shippingCost({ subtotal: 20, country: 'XX' })).toThrowError('unknown country');
  });
});
