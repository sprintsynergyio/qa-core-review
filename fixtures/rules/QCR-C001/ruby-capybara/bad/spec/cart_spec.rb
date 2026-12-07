# frozen_string_literal: true

RSpec.describe 'Cart' do
  before(:all) do
    @browser = Selenium::WebDriver.for :chrome # expect: QCR-C001
  end

  after(:all) do
    @driver&.quit
  end

  it 'opens the cart' do
    @browser.navigate.to 'https://www.saucedemo.com/cart.html'
    expect(@browser.current_url).to include('cart')
  end
end
