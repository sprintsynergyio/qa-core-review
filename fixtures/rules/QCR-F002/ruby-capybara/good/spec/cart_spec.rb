# frozen_string_literal: true

RSpec.feature 'Cart', unless: ENV['HEADLESS'] == 'false' do
  scenario 'shows continue shopping' do
    visit '/cart.html'
    expect(page).to have_button('Continue Shopping')
  end
end
