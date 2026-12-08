# frozen_string_literal: true

RSpec.describe Cart do
  it 'serialises the cart' do
    cart = Cart.new.add('sauce-labs-backpack')
    expect(cart.to_json).to match_snapshot('cart_json') # expect: QCR-P001
  end
end
