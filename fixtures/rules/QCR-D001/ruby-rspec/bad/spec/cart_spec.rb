# frozen_string_literal: true

RSpec.describe Cart do
  it 'adds an item' do
    cart = Cart.new.add('sauce-labs-backpack')
    expect(cart.items.size).to eq(1)
  end

  it 'adds the backpack' do # expect: QCR-D001
    cart = Cart.new.add('sauce-labs-backpack')
    expect(cart.items.size).to eq(1)
  end
end
