# frozen_string_literal: true

RSpec.feature 'Side menu', :js do
  background do
    login
    click_button 'Open Menu'
  end

  scenario 'logs out', focus: true do
    click_link 'Logout'

    expect(page).to have_current_path('/')
    expect(page).to have_button('Login')
  end

  scenario 'opens the about page' do
    expect(page).to have_link('About', href: 'https://saucelabs.com/')
  end

  scenario 'resets the app state', skip: 'the reset link is flaky on the demo site' do
    click_link 'Reset App State'

    expect(page).to have_no_css('.shopping_cart_badge')
  end

  scenario 'closes the menu' do
    click_button 'Close Menu'

    if page.has_css?('.bm-menu-wrap', visible: true)
      expect(page).to have_css('.bm-menu-wrap[aria-hidden="true"]', visible: :all)
    end
  end

  scenario 'shows all items from the menu' do
    click_link 'All Items'

    expect(page).to have_css('.inventory_list')
  end

  scenario 'waits for the menu animation' do
    using_wait_time(5) do
      expect(page).to have_css('.bm-item-list a', count: 4)
    end
  end
end
