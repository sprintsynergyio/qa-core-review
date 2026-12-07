# frozen_string_literal: true

RSpec.feature 'Inventory' do
  scenario 'adds the backpack' do
    visit '/inventory.html'
    find('[data-test="add-to-cart-sauce-labs-backpack"]').click
    expect(page).to have_css('.shopping_cart_badge', text: '1')
  end
end
