# frozen_string_literal: true

RSpec.feature 'Menu' do
  scenario 'logs out', focus: true do # expect: QCR-F001
    visit '/inventory.html'
    click_button 'Open Menu'
    click_link 'Logout'
    expect(page).to have_current_path('/')
  end
end
