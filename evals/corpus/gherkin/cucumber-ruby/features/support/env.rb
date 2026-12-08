require 'capybara/cucumber'
require 'rspec/expectations'
require_relative 'pages/login_page'
require_relative 'pages/inventory_page'
require_relative 'pages/checkout_page'

Capybara.default_driver = :selenium_chrome_headless
Capybara.app_host = 'https://www.saucedemo.com'

module PageObjects
  def login_page
    @login_page ||= LoginPage.new(page)
  end

  def inventory_page
    @inventory_page ||= InventoryPage.new(page)
  end

  def checkout_page
    @checkout_page ||= CheckoutPage.new(page)
  end
end

World(PageObjects)

After do
  Capybara.reset_sessions!
end
