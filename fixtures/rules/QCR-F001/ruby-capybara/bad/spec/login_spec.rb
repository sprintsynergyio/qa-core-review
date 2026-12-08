# frozen_string_literal: true

RSpec.feature 'Login' do
  fscenario 'a standard user logs in' do # expect: QCR-F001
    visit '/'
    expect(page).to have_button('Login')
  end
end
