# frozen_string_literal: true

RSpec.feature 'Checkout' do
  background { visit '/checkout-step-one.html' }

  scenario 'shows the form' do
    expect(page).to have_field('postal-code')
  end
end
