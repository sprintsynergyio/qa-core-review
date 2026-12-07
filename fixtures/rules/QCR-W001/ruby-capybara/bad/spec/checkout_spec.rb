# frozen_string_literal: true

RSpec.feature 'Checkout' do
  background do
    visit '/checkout-step-one.html'
    sleep(1.5) # expect: QCR-W001
  end

  scenario 'shows the form' do
    expect(page).to have_field('first-name')
  end
end
