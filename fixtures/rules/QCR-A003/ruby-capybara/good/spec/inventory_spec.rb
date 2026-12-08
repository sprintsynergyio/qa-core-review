# frozen_string_literal: true

RSpec.feature 'Inventory' do
  scenario 'shows the products' do
    visit '/inventory.html'
    expect(page).to have_css('.inventory_item', count: 6)
  end
end
