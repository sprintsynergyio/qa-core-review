# frozen_string_literal: true

RSpec.feature 'Login' do
  scenario 'a standard user logs in' do
    visit '/'
    fill_in 'user-name', with: 'standard_user'
    fill_in 'password', with: 'secret_sauce'
    click_button 'Login'
    expect(page).to have_current_path('/inventory.html')
  end
end
