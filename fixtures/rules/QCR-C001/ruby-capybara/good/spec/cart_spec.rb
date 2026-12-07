# frozen_string_literal: true

RSpec.describe 'Cart' do
  before(:all) do
    @browser = Selenium::WebDriver.for :chrome
  end

  after(:all) do
    @browser.quit
  end

  it 'opens the cart page' do
    @browser.navigate.to 'https://www.saucedemo.com/cart.html'
    expect(@browser.current_url).to end_with('cart.html')
  end
end
