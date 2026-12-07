# frozen_string_literal: true

RSpec.feature 'Cart' do
  scenario 'shows the badge' do
    visit '/inventory.html'
    click_button 'add-to-cart-sauce-labs-fleece-jacket'
    expect(page).to have_css('.shopping_cart_badge', text: '1')
  end
end
