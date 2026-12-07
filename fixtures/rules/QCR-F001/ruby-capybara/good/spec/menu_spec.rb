# frozen_string_literal: true

RSpec.feature 'Menu', js: true do
  scenario 'shows the about link' do
    visit '/inventory.html'
    click_button 'Open Menu'
    expect(page).to have_link('About')
  end
end
