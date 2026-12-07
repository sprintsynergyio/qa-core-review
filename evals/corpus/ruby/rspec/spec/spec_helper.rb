# frozen_string_literal: true

require 'json'
require 'tempfile'
require 'climate_control'
require 'rspec/snapshot'
require 'timecop'
require 'shop'

Dir[File.join(__dir__, 'support', '**', '*.rb')].sort.each { |file| require file }

RSpec.configure do |config|
  config.expect_with :rspec do |expectations|
    expectations.include_chain_clauses_in_custom_matcher_descriptions = true
    expectations.syntax = %i[should expect]
  end

  config.mock_with :rspec do |mocks|
    mocks.verify_partial_doubles = true
  end

  config.filter_run_when_matching :focus
  config.disable_monkey_patching!
  config.order = :random
  Kernel.srand config.seed
end

def fixture_path(name)
  File.join(__dir__, 'fixtures', name)
end
