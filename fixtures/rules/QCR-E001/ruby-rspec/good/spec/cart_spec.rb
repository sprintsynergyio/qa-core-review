# frozen_string_literal: true

RSpec.describe Cart do
  it 'empties the cart' do
    cart = Cart.new.add('sauce-labs-fleece-jacket')
    cart.clear
    expect(cart.items).to be_empty
  rescue Exception => e
    warn 'clear failed'
    raise e
  end
end
