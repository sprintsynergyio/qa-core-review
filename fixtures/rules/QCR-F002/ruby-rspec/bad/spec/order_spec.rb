# frozen_string_literal: true

RSpec.describe Order do
  it 'refunds the order', skip: 'waiting for the payments sandbox' do # expect: QCR-F002
    expect(Order.new(total: 4).refund!.state).to eq(:refunded)
  end

  it 'reorders' do # expect: QCR-F002
    skip 'not built yet'
    expect(Order.new(total: 5).reorder.total).to eq(5)
  end
end
