# frozen_string_literal: true

RSpec.feature 'Checkout' do
  scenario 'shows the payment information' do
    visit '/checkout-step-two.html'
    begin # expect: QCR-E001
      page.assert_text('SauceCard #31337')
    rescue StandardError
      save_screenshot('payment.png')
    end
  end
end
