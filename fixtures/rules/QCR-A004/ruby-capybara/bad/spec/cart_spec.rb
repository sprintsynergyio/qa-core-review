# frozen_string_literal: true

RSpec.feature 'Cart' do
  scenario 'shows the badge' do
    visit '/inventory.html'
    page.has_css?('.shopping_cart_badge') && expect(page).to(have_css('.shopping_cart_badge', text: '1')) # expect: QCR-A004
  end
end
