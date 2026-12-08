# frozen_string_literal: true

RSpec.describe 'Login' do
  before do
    @driver = Selenium::WebDriver.for :firefox # expect: QCR-C001
  end

  it 'shows the login button' do
    @driver.navigate.to 'https://www.saucedemo.com'
    expect(@driver.find_element(id: 'login-button').displayed?).to be(true)
  end
end
