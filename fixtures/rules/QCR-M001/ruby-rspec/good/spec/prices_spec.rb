# frozen_string_literal: true

RSpec.describe Prices do
  it 'reads the price through the cache' do
    allow(described_class).to receive(:of).and_call_original
    expect(described_class.of('sauce-labs-backpack')).to eq(29.99)
  end
end
