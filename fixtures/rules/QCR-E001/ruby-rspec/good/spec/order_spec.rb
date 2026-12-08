# frozen_string_literal: true

RSpec.describe Order do
  it 'is placed' do
    order = Order.new(total: 15.98)
    begin
      order.place!
    rescue Order::Locked
      order.unlock!
      retry
    end
    expect(order.state).to eq(:placed)
  end
end
