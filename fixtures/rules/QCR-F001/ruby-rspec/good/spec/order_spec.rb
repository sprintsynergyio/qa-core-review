# frozen_string_literal: true

RSpec.describe Order do
  it 'is cancelled', :aggregate_failures do
    order = Order.new(total: 3).cancel!
    expect(order.state).to eq(:cancelled)
    expect(order.refund).to eq(3)
  end
end
