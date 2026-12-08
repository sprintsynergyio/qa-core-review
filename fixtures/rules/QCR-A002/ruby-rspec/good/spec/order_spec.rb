# frozen_string_literal: true

RSpec.describe Order do
  it 'has no coupon' do
    expect(Order.new(total: 49.99).coupon).to be_nil
  end
end
