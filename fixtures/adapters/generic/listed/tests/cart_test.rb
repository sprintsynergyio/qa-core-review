require "minitest/autorun"
require "cart"

# Minitest: the Ruby adapter reads RSpec only, so this file is listed for the LLM review.
class CartTest < Minitest::Test
  def test_add
    cart = Cart.new
    cart.add("backpack", 1)
    assert_equal 1, cart.size
  end
end
