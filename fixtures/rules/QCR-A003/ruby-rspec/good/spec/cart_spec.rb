# frozen_string_literal: true

RSpec.describe Cart do
  subject(:cart) { Cart.new }

  it 'adds an item' do
    cart.add('sauce-labs-backpack')
    expect(cart.items).to eq(['sauce-labs-backpack'])
  end
end
