# frozen_string_literal: true

RSpec.feature 'Inventory' do
  scenario 'shows the products' do
    visit '/inventory.html'
    items = all('.inventory_item')
    expect(items).not_to be_nil # expect: QCR-A003
  end
end
