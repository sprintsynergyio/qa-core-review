# frozen_string_literal: true

RSpec.feature 'Cart' do
  scenario 'removes the onesie' do
    visit '/cart.html'
    within(:xpath, '//div[@class="cart_list"]') { click_button 'remove-sauce-labs-onesie' }
    expect(page).to have_no_css('.cart_item')
  end
end
