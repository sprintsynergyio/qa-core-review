# frozen_string_literal: true

RSpec.describe 'Smoke' do
  it 'opens the shop' do
    driver = Selenium::WebDriver.for :chrome
    driver.navigate.to 'https://www.saucedemo.com/'
    expect(driver.title).to eq('Swag Labs')
  ensure
    driver&.quit
  end
end
