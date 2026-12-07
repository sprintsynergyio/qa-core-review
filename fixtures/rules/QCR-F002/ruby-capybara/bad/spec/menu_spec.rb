# frozen_string_literal: true

RSpec.feature 'Menu' do
  scenario 'resets the app', :skip do # expect: QCR-F002
    visit '/inventory.html'
    click_link 'Reset App State'
    expect(page).to have_no_css('.shopping_cart_badge')
  end
end
