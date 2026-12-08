# frozen_string_literal: true

RSpec.describe Order do
  it 'serialises the order' do
    hash = Order.new(total: 7.99).to_h
    expect(hash).to match_snapshot('order_small')
    expect(hash[:total]).to eq(7.99)
  end
end
