# frozen_string_literal: true

RSpec.describe Shipping do # expect: QCR-N001
  it 'charges standard shipping' do
    expect(Shipping.cost(:standard)).to eq(4.99)
  end

  it 'charges express shipping' do
    expect(Shipping.cost(:express)).to eq(14.99)
  end
end
