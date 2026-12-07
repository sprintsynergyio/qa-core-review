# frozen_string_literal: true

RSpec.feature 'Inventory' do
  scenario 'adds the first product' do
    visit '/inventory.html'
    find(:xpath, '/html/body/div/div/div[2]/div/button').click # expect: QCR-S001
    expect(page).to have_css('.shopping_cart_badge', text: '1')
  end
end
