# frozen_string_literal: true

RSpec.feature 'Cart' do
  scenario 'lists the onesie' do
    visit '/cart.html'
    find('#cookie-banner .close').click rescue nil
    expect(page).to have_content('Sauce Labs Onesie')
  end
end
