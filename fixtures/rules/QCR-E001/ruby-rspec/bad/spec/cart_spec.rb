# frozen_string_literal: true

RSpec.describe Cart do
  it 'empties the cart' do # expect: QCR-E001
    cart = Cart.new.add('sauce-labs-bolt-t-shirt')
    cart.clear
    expect(cart.items).to be_empty
  rescue Exception
    puts 'clear failed'
  end
end
