# frozen_string_literal: true

RSpec.feature 'Inventory' do
  scenario 'shows a price for every product' do
    visit '/inventory.html'
    within('.inventory_list') do
      expect(page).to have_css('.inventory_item_price', count: 6)
    end
  end
end
