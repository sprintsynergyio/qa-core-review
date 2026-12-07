# frozen_string_literal: true

RSpec.feature 'Confirmation' do
  scenario 'thanks the customer' do
    visit '/checkout-complete.html'
    begin
      page.assert_selector('.complete-header', text: 'Thank you for your order!')
    rescue Capybara::ExpectationNotMet
      save_screenshot('confirmation.png')
      raise
    end
  end
end
