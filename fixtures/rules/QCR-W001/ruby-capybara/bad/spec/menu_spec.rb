# frozen_string_literal: true

RSpec.feature 'Menu' do
  scenario 'opens the menu' do
    visit '/inventory.html'
    click_button 'Open Menu'
    sleep 1 # expect: QCR-W001
    click_link 'About'
    expect(page).to have_current_path(%r{saucelabs})
  end
end
