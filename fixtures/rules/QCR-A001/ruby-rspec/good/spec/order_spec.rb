# frozen_string_literal: true

RSpec.describe Order do
  def expect_placed(order)
    expect(order.state).to eq(:placed)
  end

  it 'places the order' do
    order = Order.new(total: 7.99)
    order.place!
    expect_placed(order)
  end
end
