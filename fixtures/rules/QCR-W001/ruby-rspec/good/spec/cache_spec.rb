# frozen_string_literal: true

RSpec.describe PriceCache do
  it 'expires after a minute' do
    PriceCache.warm
    Timecop.travel(Time.now + 61) do
      expect(PriceCache.get('sauce-labs-onesie')).to be_nil
    end
  end
end
