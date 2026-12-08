# frozen_string_literal: true

RSpec.feature 'Cart' do
  scenario 'adds the bike light' do
    visit '/inventory.html'
    click_button 'add-to-cart-sauce-labs-bike-light'
    page.assert_text('Remove')
  end
end
