require 'minitest'
require 'rspec/expectations'

World(Minitest::Assertions)

Before do
  @cart = []
end
