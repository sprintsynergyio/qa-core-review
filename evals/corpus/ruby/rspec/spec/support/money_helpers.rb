# frozen_string_literal: true

module MoneyHelpers
  def expect_money(money, cents:, currency: 'USD')
    expect(money.cents).to eq(cents)
    expect(money.currency).to eq(currency)
  end

  def build_money(amount)
    Shop::Money.from_amount(amount, 'USD')
  end
end

RSpec.configure do |config|
  config.include MoneyHelpers
end
