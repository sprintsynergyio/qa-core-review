# frozen_string_literal: true

class LoginPage
  include Capybara::DSL
  include RSpec::Matchers

  def open
    visit '/'
    self
  end

  def login_as(user, password: 'secret_sauce')
    fill_in 'user-name', with: user
    fill_in 'password', with: password
    click_button 'Login'
  end

  def expect_error(text)
    expect(page).to have_css('[data-test="error"]', text: text)
  end
end
