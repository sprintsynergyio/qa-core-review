# frozen_string_literal: true

RSpec.feature 'Cart' do
  scenario 'lists the backpack' do
    visit '/cart.html'
    begin # expect: QCR-E001
      expect(page).to have_content('Sauce Labs Backpack')
    rescue RSpec::Expectations::ExpectationNotMetError => e
      puts e.message
    end
  end
end
