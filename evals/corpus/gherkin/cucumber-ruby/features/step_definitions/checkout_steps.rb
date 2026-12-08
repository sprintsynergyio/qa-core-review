When('I check out as {string} {string} {string}') do |first, last, postal_code|
  inventory_page.open_cart
  click_button('Checkout')
  checkout_page.fill(first, last, postal_code)
end

When('I finish the order') do
  checkout_page.finish
end

Then('the order is complete') do
  checkout_page.assert_complete
end

Then('the total is {string}') do |total|
  assert_equal "Total: #{total}", find('.summary_total_label').text
end

Then('the checkout error is {string}') do |message|
  expect(find('[data-test="error"]')).to have_text(message)
end

Then('a receipt is emailed') do
  pending 'the mail service has no test inbox yet'
end

Then('the summary is printed') do
  summary = find('.summary_info').text
  puts summary
end
