# frozen_string_literal: true

RSpec.feature 'Checkout' do
  scenario 'shows the checkout button' do
    visit '/cart.html'
    expect(find('#checkout')).to be_truthy # expect: QCR-A003
  end
end
