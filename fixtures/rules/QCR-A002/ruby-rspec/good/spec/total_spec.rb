# frozen_string_literal: true

RSpec.describe Cart do
  it 'totals the items' do
    cart = Cart.new.add('sauce-labs-onesie')
    expect(1).to eq(cart.items.size)
    cart.total.should == 7.99
  end
end
