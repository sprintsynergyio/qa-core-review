import { formatPrice } from './price-formatter';

describe('formatPrice', () => {
  it('formats a whole number', () => {
    expect(formatPrice(30)).toBe('$30.00');
  });

  it('formats cents', () => {
    expect(formatPrice(7.99)).toBe('$7.99');
  });

  it('formats a large number', () => {
    expect(formatPrice(1234567.5)).toMatchSnapshot();
  });

  it('formats cents', () => {
    expect(formatPrice(7.99)).toBe('$7.99');
  });

  it.each([
    [0, '$0.00'],
    [0.5, '$0.50'],
    [19.999, '$20.00'],
  ])('formats %p as %p', (value, text) => {
    expect(formatPrice(value)).toBe(text);
  });
});
