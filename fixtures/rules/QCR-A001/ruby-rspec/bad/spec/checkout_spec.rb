# frozen_string_literal: true

RSpec.describe Checkout do
  it 'charges the card' do
    receipt = Checkout.new.pay(29.99)
    expect(receipt.status).to eq(:paid)
  end

  specify 'prints the receipt' do # expect: QCR-A001
    receipt = Checkout.new.pay(9.99)
    puts receipt.to_s
  end
end
