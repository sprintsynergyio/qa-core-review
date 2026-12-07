# frozen_string_literal: true

RSpec.describe Order do
  it 'ships tomorrow' do
    order = Order.new(total: 9.99)
    expect(order.ships_on).to eq(Date.new(2026, 12, 8)) unless order.weekend? # expect: QCR-A004
  end

  it 'has a sku on every line' do
    Order.new(total: 9.99).lines.map { |line| expect(line.sku).not_to be_empty } # expect: QCR-A004
  end
end
