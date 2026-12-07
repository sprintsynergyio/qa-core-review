# frozen_string_literal: true

RSpec.feature 'Login' do
  let(:login_page) { LoginPage.new }

  background do
    login_page.open
  end

  scenario 'a standard user reaches the inventory' do
    login_page.login_as('standard_user')

    expect(page).to have_current_path('/inventory.html')
    expect(page).to have_css('.title', text: 'Products')
  end

  scenario 'a locked out user sees an error' do
    login_page.login_as('locked_out_user')

    login_page.expect_error('Sorry, this user has been locked out.')
  end

  scenario 'a wrong password is rejected' do
    login_page.login_as('standard_user', password: 'wrong')

    expect(page).to have_content('Username and password do not match')
    expect(page).to have_no_current_path('/inventory.html')
  end

  scenario 'the user name is required' do
    click_button 'Login'

    expect(page).to have_css('[data-test="error"]', text: 'Username is required')
  end

  scenario 'a performance glitch user logs in' do
    login_page.login_as('performance_glitch_user')
    sleep 5

    expect(page).to have_css('.inventory_list')
  end

  scenario 'the login button is shown' do
    expect(find('#login-button')).to be_truthy
  end

  scenario 'a problem user logs in' do
    login_page.login_as('problem_user')
  end

  xscenario 'a visual user sees the shifted layout' do
    login_page.login_as('visual_user')

    expect(page).to have_css('.inventory_item', count: 6)
  end
end
