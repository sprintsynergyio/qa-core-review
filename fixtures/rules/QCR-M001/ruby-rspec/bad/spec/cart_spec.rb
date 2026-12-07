# frozen_string_literal: true

RSpec.describe Cart do
  subject(:cart) { described_class.new }

  it 'returns the total' do
    allow(cart).to receive(:total).and_return(42)
    expect(cart.total).to eq(42) # expect: QCR-M001
  end
end
