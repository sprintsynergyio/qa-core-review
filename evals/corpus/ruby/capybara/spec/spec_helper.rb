# frozen_string_literal: true

require 'capybara/rspec'
require 'selenium-webdriver'

Capybara.configure do |config|
  config.app_host = 'https://www.saucedemo.com'
  config.run_server = false
  config.default_driver = :selenium_chrome_headless
  config.javascript_driver = :selenium_chrome_headless
  config.default_max_wait_time = 5
  config.test_id = 'data-test'
end

Dir[File.join(__dir__, 'support', '**', '*.rb')].sort.each { |file| require file }

RSpec.configure do |config|
  config.filter_run_when_matching :focus
  config.disable_monkey_patching!
end
