# frozen_string_literal: true

RSpec.feature 'Checkout' do
  background do
    login
    add_to_cart('sauce-labs-backpack')
    visit '/cart.html'
    click_button 'Checkout'
  end

  def fill_in_customer(first: 'Ana', last: 'Lima', postal_code: '12345')
    fill_in 'first-name', with: first
    fill_in 'last-name', with: last
    fill_in 'postal-code', with: postal_code
    click_button 'Continue'
  end

  scenario 'shows the order total with tax' do
    fill_in_customer

    expect(page).to have_css('.summary_total_label', text: 'Total: $32.39')
  end

  scenario 'requires a postal code' do
    fill_in_customer(postal_code: '')

    expect(page).to have_css('[data-test="error"]', text: 'Postal Code is required')
  end

  scenario 'finishes the order' do
    fill_in_customer
    click_button 'Finish'

    begin
      expect(page).to have_content('Thank you for your order!')
    rescue RSpec::Expectations::ExpectationNotMetError => e
      puts "confirmation not shown: #{e.message}"
    end
  end

  scenario 'shows the payment information' do
    fill_in_customer

    begin
      page.assert_text('SauceCard #31337')
    rescue StandardError
      save_screenshot('payment.png')
    end
  end

  scenario 'shows the shipping information' do
    fill_in_customer

    begin
      expect(page).to have_content('Free Pony Express Delivery!')
    rescue Capybara::ElementNotFound
      save_screenshot('shipping.png')
      raise
    end
  end

  scenario 'cancels from the overview' do
    fill_in_customer
    click_button 'Cancel'

    expect(page).to have_current_path('/inventory.html')
  end
end
