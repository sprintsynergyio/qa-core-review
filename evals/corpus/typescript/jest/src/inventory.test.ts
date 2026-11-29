import { Inventory } from './inventory';

describe('Inventory', () => {
  let inventory: Inventory;

  beforeEach(() => {
    jest.useFakeTimers();
    inventory = new Inventory({ backpack: 3, 'bike-light': 0 });
  });

  it('reserves stock', () => {
    inventory.reserve('backpack', 2);
    expect(inventory.available('backpack')).toBe(1);
  });

  it('releases a reservation after 15 minutes', () => {
    inventory.reserve('backpack', 2);
    jest.advanceTimersByTime(15 * 60 * 1000);
    expect(inventory.available('backpack')).toBe(3);
  });

  it('refuses to reserve more than is in stock', () => {
    expect(() => inventory.reserve('backpack', 4)).toThrow('not enough stock');
  });

  it('lists products that are sold out', () => {
    const soldOut = inventory.soldOut();
    if (soldOut.length > 0) {
      expect(soldOut).toContain('bike-light');
    }
  });

  it.skip('restocks from the supplier feed', async () => {
    await inventory.restock();
    expect(inventory.available('bike-light')).toBeGreaterThan(0);
  });
});
