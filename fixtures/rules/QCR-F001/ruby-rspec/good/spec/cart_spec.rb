# frozen_string_literal: true

require 'cart'

RSpec.describe Cart do
  it 'adds two items' do
    cart = Cart.new
    cart.add('bike-light', 2)
    expect(cart.size).to eq(2)
  end
end
