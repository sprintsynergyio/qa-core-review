# frozen_string_literal: true

RSpec.feature 'Login' do
  scenario 'a glitch user logs in' do
    visit '/'
    fill_in 'user-name', with: 'performance_glitch_user'
    click_button 'Login'
    expect(page).to have_css('.inventory_list', wait: 10)
  end
end
