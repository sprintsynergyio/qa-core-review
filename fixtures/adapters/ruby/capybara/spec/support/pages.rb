# frozen_string_literal: true

class InventoryPage
  include Capybara::DSL

  def open
    visit '/inventory.html'
  end

  def expect_badge(count)
    expect(page).to have_css('.shopping_cart_badge', text: count.to_s)
  end
end
