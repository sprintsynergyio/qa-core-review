# frozen_string_literal: true

RSpec.feature 'Checkout' do
  scenario 'shows the shipping information' do
    visit '/checkout-step-two.html'
    begin
      expect(page).to have_content('Free Pony Express Delivery!')
    rescue Capybara::ElementNotFound
      save_screenshot('shipping.png')
    end
  end
end
