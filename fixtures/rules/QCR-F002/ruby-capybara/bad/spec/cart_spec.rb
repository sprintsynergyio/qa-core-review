# frozen_string_literal: true

RSpec.xfeature 'Cart' do # expect: QCR-F002
  scenario 'is empty' do
    visit '/cart.html'
    expect(page).to have_no_css('.cart_item')
  end
end
