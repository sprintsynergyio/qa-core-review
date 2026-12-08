Given('an empty cart') do
  @cart = []
end

When('I add {int} item(s)') do |count|
  count.times { @cart << 'item' }
end

When(/^I add the (\w+)$/i) do |name|
  @cart << name
end

Then('the cart has {int} item(s)') do |count|
  expect_cart_size(count)
end

And('the cart holds {string}') do |name|
  assert_includes @cart, name
end

But('the cart is not empty') do
  refute_empty @cart
end

Step('the cart is checked') do
  raise 'the cart is empty' if @cart.empty?
end

Then 'the total is shown' do
  puts @cart.size
end

Then(/^the receipt is sent$/) do
  pending
end
