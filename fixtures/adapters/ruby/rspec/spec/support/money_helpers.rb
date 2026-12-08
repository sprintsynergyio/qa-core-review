# frozen_string_literal: true

module MoneyHelpers
  def expect_cents(money, cents)
    expect(money.cents).to eq(cents)
  end

  def build_money(amount)
    Shop::Money.from_amount(amount)
  end
end
