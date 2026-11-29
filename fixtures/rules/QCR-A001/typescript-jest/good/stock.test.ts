import { Stock } from '../src/stock';

it('adds stock', () => {
  const stock = new Stock();
  stock.add('backpack', 3);
  expect(stock.count('backpack')).toBe(3);
});
