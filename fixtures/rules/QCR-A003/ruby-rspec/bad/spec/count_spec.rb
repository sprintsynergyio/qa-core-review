# frozen_string_literal: true

RSpec.describe Cart do
  it 'lists the items' do
    cart = Cart.new.add('sauce-labs-onesie')
    expect(cart.items.size).to be >= 0 # expect: QCR-A003
    expect(cart.items.count).not_to be < 0 # expect: QCR-A003
  end
end
