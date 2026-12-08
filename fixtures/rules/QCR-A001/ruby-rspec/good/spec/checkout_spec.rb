# frozen_string_literal: true

RSpec.describe Checkout do
  it 'refuses a declined card' do
    expect { Checkout.new.pay(1.0, card: '4000000000000002') }.to raise_error(Checkout::Declined)
  end
end
