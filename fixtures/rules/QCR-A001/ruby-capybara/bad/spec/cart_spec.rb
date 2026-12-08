# frozen_string_literal: true

RSpec.feature 'Cart' do
  scenario 'adds the backpack' do # expect: QCR-A001
    visit '/inventory.html'
    click_button 'add-to-cart-sauce-labs-backpack'
  end
end
