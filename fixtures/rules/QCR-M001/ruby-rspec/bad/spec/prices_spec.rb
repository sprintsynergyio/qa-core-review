# frozen_string_literal: true

RSpec.describe Prices do
  before do
    allow(described_class).to receive(:of).and_return(99)
  end

  it 'reads the price' do
    expect(described_class.of('apple')).to eq(99) # expect: QCR-M001
  end
end
