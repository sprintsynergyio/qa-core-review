# frozen_string_literal: true

RSpec.feature 'Login' do
  xscenario 'a visual user logs in' do # expect: QCR-F002
    visit '/'
    expect(page).to have_button('Login')
  end
end
