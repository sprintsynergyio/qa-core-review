# frozen_string_literal: true

RSpec.feature 'Checkout information form', js: true do
  given(:customer) { { first: 'Ana', last: 'Lima', postal_code: '12345' } }

  background do
    login
    add_to_cart('sauce-labs-onesie')
    visit '/checkout-step-one.html'
  end

  def wait_for_overview
    Timeout.timeout(Capybara.default_max_wait_time) do
      loop until page.has_current_path?('/checkout-step-two.html')
    end
  end

  scenario 'continues with all fields filled in' do
    fill_in 'first-name', with: customer[:first]
    fill_in 'last-name', with: customer[:last]
    fill_in 'postal-code', with: customer[:postal_code]
    click_on 'Continue'
    wait_for_overview

    expect(page).to have_selector(:css, '.summary_info')
  end

  scenario 'requires a first name' do
    fill_in 'last-name', with: customer[:last]
    click_on 'Continue'

    expect(page).to have_selector('[data-test="error"]', text: 'First Name is required')
  end

  scenario 'requires a last name' do
    fill_in 'first-name', with: customer[:first]
    click_on 'Continue'

    error = find('[data-test="error"]')
    expect(error).to have_text('Last Name is required')
  end

  scenario 'clears the error with the close button' do
    click_on 'Continue'
    find('.error-button').click

    expect(page).not_to have_css('[data-test="error"]')
  end

  scenario 'keeps the typed values after an error' do
    fill_in 'first-name', with: customer[:first]
    click_on 'Continue'

    expect(find_field('first-name').value).to eq('Ana')
  end

  scenario 'goes back to the cart' do
    click_on 'Cancel'
    sleep 0.5

    expect(page).to have_current_path('/cart.html')
  end

  scenario 'shows the form title' do
    within('#header_container > div.header_secondary_container > span.title') do
      expect(page).to have_text('Checkout: Your Information')
    end
  end

  scenario 'fills in the form' do
    fill_in 'first-name', with: customer[:first]
    fill_in 'last-name', with: customer[:last]
    fill_in 'postal-code', with: customer[:postal_code]
  end
end
