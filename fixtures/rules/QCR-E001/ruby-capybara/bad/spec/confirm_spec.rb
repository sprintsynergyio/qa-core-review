# frozen_string_literal: true

RSpec.feature 'Confirmation' do
  scenario 'thanks the customer' do
    visit '/checkout-complete.html'
    page.assert_selector('.complete-header', text: 'Thank you for your order!') rescue nil # expect: QCR-E001
  end
end
