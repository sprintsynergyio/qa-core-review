class CheckoutPage
  include RSpec::Matchers

  def initialize(page)
    @page = page
  end

  def fill(first, last, postal_code)
    @page.fill_in('first-name', with: first)
    @page.fill_in('last-name', with: last)
    @page.fill_in('postal-code', with: postal_code)
    @page.click_button('Continue')
  end

  def finish
    @page.click_button('Finish')
  end

  def assert_complete
    expect(@page).to have_content('Thank you for your order!')
  end
end
