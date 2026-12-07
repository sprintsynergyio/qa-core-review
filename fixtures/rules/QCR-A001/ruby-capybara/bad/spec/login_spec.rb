# frozen_string_literal: true

RSpec.feature 'Login' do
  scenario 'a standard user logs in' do # expect: QCR-A001
    visit '/'
    fill_in 'user-name', with: 'standard_user'
    fill_in 'password', with: 'secret_sauce'
    click_button 'Login'
  end
end
