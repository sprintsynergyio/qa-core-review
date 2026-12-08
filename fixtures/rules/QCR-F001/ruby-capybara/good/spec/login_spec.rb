# frozen_string_literal: true

RSpec.feature 'Login' do
  scenario 'shows the login form' do
    visit '/'
    expect(page).to have_field('user-name')
  end
end
