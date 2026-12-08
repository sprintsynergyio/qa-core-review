# frozen_string_literal: true

RSpec.describe 'Login with Selenium' do
  it 'logs in' do
    driver = Selenium::WebDriver.for :chrome
    driver.find_element(id: 'login-button').click
    expect(driver.find_element(css: '[data-test="title"]').text).to eq('Products')
  ensure
    driver&.quit
  end
end
