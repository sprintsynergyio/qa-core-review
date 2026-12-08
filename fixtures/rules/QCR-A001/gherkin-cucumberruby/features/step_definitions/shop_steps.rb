Given('I am on the shop') do
  visit('https://www.saucedemo.com/')
end

When('I log in as {string}') do |user|
  fill_in('user-name', with: user)
  fill_in('password', with: 'secret_sauce')
  click_button('Login')
end

When('I add {string} to the cart') do |name|
  click_button("add-to-cart-#{name}")
end

When('I open the cart') do
  find('.shopping_cart_link').click
end

Then('the badge shows {int}') do |count|
  expect(page).to have_css('.shopping_cart_badge', text: count.to_s)
end

Then('I see the error {string}') do |message|
  expect(find('[data-test="error"]').text).to eq(message)
end

Then('the cart lists {string}') do |name|
  expect(page).to have_css('.cart_list', text: name)
end

Then('the products are listed') do
  puts all('.inventory_item').size
end

Then('the order is confirmed') do
  pending
end
