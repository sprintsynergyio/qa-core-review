# frozen_string_literal: true

RSpec.feature 'Inventory' do
  scenario 'shows a price for every product' do
    visit '/inventory.html'
    all('.inventory_item_price').each do |price|
      expect(price.text).to start_with('$') # expect: QCR-A004
    end
  end
end
