// The module under test of tests/cart.test.ts.
const adminEmail = 'owner@example.test';

export function total(prices: number[]): number {
  return prices.reduce((sum, price) => sum + price, 0);
}

export const contact = (): string => adminEmail;
