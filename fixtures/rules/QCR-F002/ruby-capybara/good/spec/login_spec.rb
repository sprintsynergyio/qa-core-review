# frozen_string_literal: true

RSpec.feature 'Login' do
  scenario 'shows the password field' do
    visit '/'
    expect(page).to have_field('password')
  end
end
