import { Stock } from '../src/stock';

it('adds stock', () => { // expect: QCR-A001
  const stock = new Stock();
  stock.add('backpack', 3);
  console.log(stock.count('backpack'));
});
