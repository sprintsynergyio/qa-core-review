# frozen_string_literal: true

require 'shop/price_formatter'

RSpec.describe Shop::PriceFormatter do
  let(:formatter) { described_class.new(currency: 'USD') }

  it 'formats whole dollars' do
    expect(formatter.format(29)).to eq('$29.00')
  end

  it 'formats cents' do
    price = formatter.format(29.99)
    expect(price).to eq('$29.99')
  end

  it 'formats thousands with a comma' do
    expect(formatter.format(1299.5)).to eq('$1,299.50')
  end

  it 'formats a price in cents' do
    price = formatter.format(29.99)
    expect(price).to eq('$29.99')
  end

  it 'formats euros' do
    skip 'EUR formatting is not ready yet'

    euro = described_class.new(currency: 'EUR')
    expect(euro.format(29.99)).to eq('29,99 €')
  end

  it 'formats with the locale of the customer', skip: 'waiting for the i18n gem upgrade' do
    expect(formatter.format(29.99, locale: :de)).to eq('29,99 $')
  end

  it 'formats a negative amount for refunds' do
    skip 'refunds are only shown in the admin app' if ENV['STOREFRONT'] == 'true'

    expect(formatter.format(-5)).to eq('-$5.00')
  end
end
