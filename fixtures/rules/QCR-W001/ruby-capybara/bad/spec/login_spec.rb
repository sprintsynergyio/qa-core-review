# frozen_string_literal: true

RSpec.feature 'Login' do
  scenario 'a glitch user logs in' do
    visit '/'
    fill_in 'user-name', with: 'performance_glitch_user'
    click_button 'Login'
    sleep 5 # expect: QCR-W001
    expect(page).to have_css('.inventory_list')
  end
end
