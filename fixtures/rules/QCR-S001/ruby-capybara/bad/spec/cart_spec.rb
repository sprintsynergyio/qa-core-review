# frozen_string_literal: true

RSpec.feature 'Cart' do
  scenario 'removes the second item' do
    visit '/cart.html'
    find('#cart_contents_container > div > div:nth-child(2) > button').click # expect: QCR-S001
    all('.cart_item')[1].click_button('Remove') # expect: QCR-S001
    expect(page).to have_no_css('.cart_item')
  end
end
