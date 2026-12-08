class LoginPage
  include RSpec::Matchers

  def initialize(page)
    @page = page
  end

  def open
    @page.visit('/')
  end

  def sign_in(user, password = 'secret_sauce')
    @page.fill_in('user-name', with: user)
    @page.fill_in('password', with: password)
    @page.click_button('Login')
  end

  def error_text
    @page.find('[data-test="error"]').text
  end
end
