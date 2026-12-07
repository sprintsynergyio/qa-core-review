# frozen_string_literal: true

RSpec.describe Cart do
  it 'adds an item' do
    cart = Cart.new.add('sauce-labs-backpack')
    expect(cart.items) # expect: QCR-A003
  end
end
