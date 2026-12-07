# frozen_string_literal: true

RSpec.describe 'Login' do
  before do
    @driver = Selenium::WebDriver.for :firefox
  end

  after do
    @driver.quit
  end

  it 'shows the user name field' do
    @driver.navigate.to 'https://www.saucedemo.com'
    expect(@driver.find_element(id: 'user-name').displayed?).to be(true)
  end
end
