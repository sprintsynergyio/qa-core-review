# frozen_string_literal: true

RSpec.feature 'Cart' do
  scenario 'has a checkout button' do
    visit '/cart.html'
    expect(page).to have_button('Checkout')
  end
end
