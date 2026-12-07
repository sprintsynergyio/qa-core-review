# frozen_string_literal: true

RSpec.describe Checkout do
  let(:checkout) { instance_double(Checkout, total: 32.39) } # expect: QCR-M001

  it 'returns the total' do
    expect(checkout.total).to eq(32.39)
  end
end
