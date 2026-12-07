# frozen_string_literal: true

RSpec.feature 'Menu' do
  scenario 'shows the logout link' do
    visit '/inventory.html'
    click_button 'Open Menu'
    expect(page).to have_link('Logout')
  end
end
