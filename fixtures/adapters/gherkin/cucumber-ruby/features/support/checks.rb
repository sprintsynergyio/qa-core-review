module Checks
  def expect_cart_size(count)
    expect(@cart.size).to eq(count)
  end
end

World(Checks)
