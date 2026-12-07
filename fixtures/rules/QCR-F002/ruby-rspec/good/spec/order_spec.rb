# frozen_string_literal: true

RSpec.describe Order do
  it 'refunds the order', if: ENV['PAYMENTS_SANDBOX'] do
    expect(Order.new(total: 6).refund!.state).to eq(:refunded)
  end
end
