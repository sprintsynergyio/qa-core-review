# frozen_string_literal: true

RSpec.describe 'Menu', type: :feature do
  it 'opens the menu' do
    visit '/inventory.html'
    find('#react-burger-menu-btn').click
    expect(page).to have_link('Logout')
  end
end
