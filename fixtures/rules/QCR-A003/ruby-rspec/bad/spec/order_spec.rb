# frozen_string_literal: true

RSpec.describe Order do
  it 'is placed' do
    order = Order.new(total: 9.99)
    order.state.should # expect: QCR-A003
    next
    expect(order.state).to eq(:placed) # expect: QCR-A003
  end
end
