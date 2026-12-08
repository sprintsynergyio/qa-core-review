# frozen_string_literal: true

module ShopHelpers
  def login(user = 'standard_user')
    LoginPage.new.open.login_as(user)
  end

  def add_to_cart(sku)
    click_button "add-to-cart-#{sku}"
  end

  def expect_cart_count(count)
    expect(page).to have_css('.shopping_cart_badge', text: count.to_s)
  end
end

RSpec.configure do |config|
  config.include ShopHelpers, type: :feature
end
