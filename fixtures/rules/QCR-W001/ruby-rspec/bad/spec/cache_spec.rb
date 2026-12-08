# frozen_string_literal: true

RSpec.describe PriceCache do
  before do
    PriceCache.warm
    Kernel.sleep 1 # expect: QCR-W001
  end

  it 'holds the backpack price' do
    expect(PriceCache.get('sauce-labs-backpack')).to eq(29.99)
  end
end
