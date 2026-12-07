# frozen_string_literal: true

RSpec.feature 'Cart' do
  scenario 'lists the backpack' do
    visit '/cart.html'
    expect(page.has_css?('.cart_item')).to be true
  end
end
