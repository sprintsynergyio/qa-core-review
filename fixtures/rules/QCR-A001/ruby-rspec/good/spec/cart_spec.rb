# frozen_string_literal: true

RSpec.describe Cart do
  it 'adds an item' do
    cart = Cart.new
    cart.add('sauce-labs-onesie')
    expect(cart.items).to contain_exactly('sauce-labs-onesie')
  end
end
