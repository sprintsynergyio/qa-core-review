const assert = require('node:assert');
const { applyDiscount } = require('../src/discount');

describe('applyDiscount', function () {
  it('takes ten percent off', function () {
    assert.strictEqual(applyDiscount(100, 'SAVE10'), 90);
  });

  it('takes ten percent off', function () {
    assert.strictEqual(applyDiscount(100, 'SAVE10'), 90);
  });

  it.only('never goes below zero', function () {
    assert.strictEqual(applyDiscount(5, 'MINUS10'), 0);
  });

  it('ignores an unknown code', function () {
    const price = applyDiscount(100, 'NOPE');
    if (price !== 100) {
      assert.fail(`price changed to ${price}`);
    }
  });

  it('rounds to cents', function () {
    assert.ok(applyDiscount(9.99, 'SAVE10'));
    assert.strictEqual(applyDiscount(9.99, 'SAVE10'), 8.99);
  });
});
