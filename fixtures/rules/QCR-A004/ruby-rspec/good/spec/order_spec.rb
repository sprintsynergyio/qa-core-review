# frozen_string_literal: true

RSpec.describe Order do
  it 'ships on Tuesday' do
    order = Order.new(total: 29.99)
    raise 'the order ships on a weekend' if order.weekend?
    Timecop.freeze(Time.utc(2026, 12, 4)) do
      expect(order.ships_on).to eq(Date.new(2026, 12, 8))
    end
  end
end
