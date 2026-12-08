Given('I am on the login page') do
  login_page.open
end

Given(/^I am signed in as (\w+)$/) do |user|
  login_page.open
  login_page.sign_in(user)
end

When('I sign in as {string}') do |user|
  login_page.sign_in(user)
end

When('I sign in as {string} with the password {string}') do |user, password|
  login_page.sign_in(user, password)
end

Then('I see the products') do
  inventory_page.expect_loaded
end

Then('I see the error {string}') do |message|
  expect(login_page.error_text).to eq(message)
end

Then(/^the login button is (?:shown|visible)$/) do
  page.has_button?('Login')
end

Then('I am still on the login page') do
  raise "left the login page: #{page.current_path}" unless page.current_path == '/'
end
