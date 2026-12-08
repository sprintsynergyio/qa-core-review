# frozen_string_literal: true

RSpec.ffeature 'Cart' do # expect: QCR-F001
  scenario 'is empty at first' do
    visit '/cart.html'
    expect(page).to have_no_css('.cart_item')
  end
end
