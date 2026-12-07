# frozen_string_literal: true

RSpec.describe 'Login with Selenium' do
  it 'logs in' do
    driver = Selenium::WebDriver.for :chrome
    driver.find_element(xpath: '//form/div[3]/input').click # expect: QCR-S001
    expect(driver.find_element(css: '.title').text).to eq('Products')
  ensure
    driver&.quit
  end
end
