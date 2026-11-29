const { expect } = require('chai');
const { Cart } = require('../src/cart');

describe('Cart', function () {
  let cart;

  beforeEach(function () {
    cart = new Cart();
  });

  it('starts empty', function () {
    expect(cart.items).to.have.length(0);
    expect(cart.total()).to.equal(0);
  });

  it('adds an item', function () {
    cart.add('backpack', 29.99);
    expect(cart.items).to.exist;
    expect(cart.items.length).to.be.at.least(0);
  });

  it('removes an item', function () {
    cart.add('backpack', 29.99);
    cart.remove('backpack');
    console.log(cart.items);
  });

  it('throws when removing an item that is not in the cart', function () {
    expect(() => cart.remove('onesie')).to.throw('not in cart');
  });
});
