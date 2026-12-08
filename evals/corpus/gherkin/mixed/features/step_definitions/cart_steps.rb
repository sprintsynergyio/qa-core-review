# The old steps, in Ruby, still used by the cart scenarios.
When(/^I add "([^"]*)" to the cart$/) do |product|
  find('.inventory_item', text: product).click_button('Add to cart')
end

Then('the badge shows {int}') do |count|
  expect(page).to have_css('.shopping_cart_badge', text: count.to_s)
end

Then('the cart is saved') do
  pending
end
