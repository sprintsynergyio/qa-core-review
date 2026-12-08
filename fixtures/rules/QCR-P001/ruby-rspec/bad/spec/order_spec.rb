# frozen_string_literal: true

RSpec.describe Order do
  it 'serialises the order' do
    expect(Order.new(total: 15.98).to_h).to match_snapshot('order') # expect: QCR-P001
  end
end
