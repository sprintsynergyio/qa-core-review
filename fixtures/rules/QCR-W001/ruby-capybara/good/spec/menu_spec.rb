# frozen_string_literal: true

RSpec.feature 'Menu' do
  scenario 'opens the menu' do
    visit '/inventory.html'
    click_button 'Open Menu'
    using_wait_time(3) { click_link 'Reset App State' }
    expect(page).to have_no_css('.shopping_cart_badge')
  end
end
