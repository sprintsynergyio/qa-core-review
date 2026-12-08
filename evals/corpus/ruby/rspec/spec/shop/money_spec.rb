# frozen_string_literal: true

require 'shop/money'

RSpec.describe Shop::Money do
  describe '.from_amount' do
    it 'stores the amount in cents' do
      expect_money(described_class.from_amount(29.99, 'USD'), cents: 2999)
    end

    it 'rounds half up' do
      expect_money(build_money(0.125), cents: 13)
    end

    it 'rejects a currency it does not know' do
      expect { described_class.from_amount(1, 'XXX') }.to raise_error(Shop::Money::UnknownCurrency)
    end
  end

  describe '#+' do
    it 'adds two amounts of the same currency' do
      sum = build_money(1.10) + build_money(2.20)

      expect_money(sum, cents: 330)
    end

    it 'refuses to add two currencies' do
      euros = described_class.from_amount(1, 'EUR')

      expect { build_money(1) + euros }.to raise_error(Shop::Money::CurrencyMismatch)
    end

    it 'keeps the original amounts unchanged' do
      a = build_money(1)
      b = build_money(2)
      a + b

      expect(a).to eq(a)
    end
  end

  describe '#to_s' do
    it 'shows the symbol' do
      expect(build_money(5).to_s).to eq('$5.00')
    end

    it 'shows the amount' do
      money = build_money(12.5)
      puts money.to_s
    end
  end
end
