When('I add {string} to the cart') do |product|
  inventory_page.add(product)
end

When(/^I add these products:$/) do |table|
  table.raw.flatten.each { |product| inventory_page.add(product) }
end

When('I open the cart') do
  inventory_page.open_cart
end

When('I remove {string} from the cart') do |product|
  find('.cart_item', text: product).click_button('Remove')
end

Then('the badge shows {int}') do |count|
  expect(inventory_page.badge).to eq(count.to_s)
end

Then('the badge is gone') do
  expect(page).to have_no_css('.shopping_cart_badge')
end

Then('the cart lists {string}') do |product|
  expect(page).to have_css('.cart_item', text: product)
end

Then('the cart is remembered') do
  visit('/cart.html')
  puts all('.cart_item').map(&:text)
end
