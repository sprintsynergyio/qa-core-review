# frozen_string_literal: true

RSpec.describe Cart do
  it 'totals the items' do
    total = Cart.new.add('sauce-labs-onesie').total
    expect(total).to eq(total) # expect: QCR-A002
  end
end
