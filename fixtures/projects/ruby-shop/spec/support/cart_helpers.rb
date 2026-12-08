# frozen_string_literal: true

module CartHelpers
  def expect_items(cart, count)
    expect(cart.items.size).to eq(count)
  end
end
