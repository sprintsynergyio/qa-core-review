import { Coupon, parseCoupon } from './coupon';

describe('parseCoupon', () => {
  it('parses a percent coupon', () => {
    const coupon = parseCoupon('SAVE10');
    expect(coupon).toEqual<Coupon>({ kind: 'percent', value: 10 });
  });

  it('parses a fixed coupon', () => {
    const coupon = parseCoupon('MINUS5');
    expect(coupon).toBeTruthy();
    expect(coupon.kind).toBe('fixed');
    expect(coupon.value).toBe(5);
  });

  it('returns a promise for a remote coupon', () => {
    const lookup = Promise.resolve(parseCoupon('SAVE10'));
    expect(lookup).resolves.toEqual({ kind: 'percent', value: 10 });
  });

  it('rejects an unknown code', () => {
    expect(() => parseCoupon('NOPE')).toThrow(/unknown coupon/);
  });

  it('rejects an expired code', () => {
    expect(() => parseCoupon('SUMMER2020')).toThrow(/expired/);
  });
});
