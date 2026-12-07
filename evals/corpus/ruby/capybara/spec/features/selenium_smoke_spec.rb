# frozen_string_literal: true

require 'selenium-webdriver'

RSpec.describe 'Smoke test with Selenium' do
  before(:all) do
    @driver = Selenium::WebDriver.for :chrome
    @driver.manage.timeouts.implicit_wait = 2
  end

  after(:all) do
    @driver.quit
  end

  let(:wait) { Selenium::WebDriver::Wait.new(timeout: 10) }

  before do
    @driver.navigate.to 'https://www.saucedemo.com'
  end

  def log_in
    @driver.find_element(id: 'user-name').send_keys('standard_user')
    @driver.find_element(id: 'password').send_keys('secret_sauce')
    @driver.find_element(id: 'login-button').click
  end

  it 'logs in with the standard user' do
    log_in

    wait.until { @driver.current_url.include?('inventory.html') }
    expect(@driver.find_element(css: '.title').text).to eq('Products')
  end

  it 'shows the login logo' do
    logo = @driver.find_element(:class, 'login_logo')

    expect(logo.displayed?).to be(true)
  end

  it 'adds the third product to the cart' do
    log_in

    @driver.find_elements(css: '.inventory_item')[2].find_element(tag_name: 'button').click
    expect(@driver.find_element(css: '.shopping_cart_badge').text).to eq('1')
  end

  it 'refuses the cart page before login' do
    driver = Selenium::WebDriver.for :chrome
    driver.navigate.to 'https://www.saucedemo.com/cart.html'

    expect(driver.find_element(css: '[data-test="error"]').text).to include('You can only access')
  end

  it 'finds the login button' do
    button = @driver.find_element(:xpath, '//form/div[3]/input')

    expect(button.attribute('value')).to eq('Login')
  end
end
