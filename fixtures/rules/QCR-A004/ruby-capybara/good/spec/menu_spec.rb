# frozen_string_literal: true

RSpec.feature 'Menu' do
  scenario 'opens the menu' do
    visit '/inventory.html'
    click_button 'Open Menu'
    using_wait_time(5) do
      expect(page).to have_css('.bm-item-list a', count: 4)
    end
  end
end
