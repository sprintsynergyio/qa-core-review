# frozen_string_literal: true

require 'shop/discount'

RSpec.describe Shop::Discount do
  describe '.apply' do
    {
      'SAVE10' => 90.0,
      'SAVE20' => 80.0,
      'HALF' => 50.0
    }.each do |code, expected|
      it "applies #{code} to a total of 100" do
        expect(described_class.apply(100.0, code)).to eq(expected)
      end
    end

    it 'rounds to two decimals' do
      expect(described_class.apply(33.33, 'SAVE10')).to eq(30.0)
    end

    it 'rejects an unknown code' do
      expect { described_class.apply(100.0, 'NOPE') }
        .to raise_error(Shop::InvalidCodeError, 'Unknown discount code: NOPE')
    end

    fit 'never goes below zero' do
      expect(described_class.apply(5.0, 'MINUS10')).to eq(0.0)
    end
  end

  describe '.stackable?' do
    it 'allows a percentage code with free shipping' do
      expect(described_class.stackable?('SAVE10', 'FREESHIP')).to be true
    end

    xit 'does not stack two percentage codes' do
      expect(described_class.stackable?('SAVE10', 'SAVE20')).to be false
    end

    it 'does not stack the same code twice', :focus do
      expect(described_class.stackable?('SAVE10', 'SAVE10')).to be(false)
    end
  end

  describe '.expired?' do
    let(:code) { Shop::DiscountCode.new('SPRING', ends_on: Date.new(2026, 4, 30)) }

    it 'is expired after the end date' do
      Timecop.freeze(Date.new(2026, 5, 1)) do
        expect(described_class.expired?(code)).to be(true)
      end
    end

    pending 'is not expired on the end date itself' do
      Timecop.freeze(Date.new(2026, 4, 30)) do
        expect(described_class.expired?(code)).to be(false)
      end
    end
  end
end
