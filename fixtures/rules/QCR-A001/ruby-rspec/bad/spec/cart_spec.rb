# frozen_string_literal: true

RSpec.describe Cart do
  it 'adds an item' do # expect: QCR-A001
    cart = Cart.new
    cart.add('sauce-labs-backpack')
  end
end
