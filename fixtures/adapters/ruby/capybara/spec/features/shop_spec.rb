# frozen_string_literal: true

RSpec.feature 'Shop', js: true do
  given(:inventory) { InventoryPage.new }
  given!(:user) { 'standard_user' }

  background do
    visit '/'
    fill_in 'user-name', with: user
    click_button 'Login'
  end

  scenario 'shows the inventory' do
    expect(page).to have_content('Products')
    expect(page).to have_text('Sauce Labs Backpack')
    expect(page).to have_css('.inventory_item', count: 6)
    expect(page).to have_selector(:css, '.inventory_list')
    expect(page).to have_xpath('//div[@class="inventory_list"]')
    expect(page).to have_link('Sauce Labs Backpack')
    expect(page).to have_button('Add to cart')
    expect(page).to have_field('search')
    expect(page).to have_checked_field('remember')
    expect(page).to have_unchecked_field('newsletter')
    expect(page).to have_select('product_sort_container')
    expect(page).to have_table('orders')
    expect(page).to have_title('Swag Labs')
    expect(page).to have_current_path('/inventory.html')
    expect(page).to have_no_content('Error')
    expect(page).to have_no_css('[data-test="error"]')
    expect(find('#react-burger-menu-btn')).to be_visible
  end

  scenario 'uses the assertion methods' do
    page.assert_text('Products')
    page.assert_content('Backpack')
    assert_selector('.inventory_item', count: 6)
    assert_css('.inventory_list')
    assert_xpath('//div[@id="inventory_container"]')
    assert_current_path('/inventory.html')
    assert_title('Swag Labs')
    assert_no_text('Error')
    inventory.expect_badge(0)
  end

  scenario 'rescues a failed Capybara assertion' do
    begin
      page.assert_text('Thank you')
    rescue StandardError
      save_screenshot('a.png')
    end
    begin
      assert_selector('.complete-header')
    rescue Capybara::CapybaraError, Capybara::ElementNotFound
      save_screenshot('b.png')
    end
    begin
      assert_current_path('/checkout-complete.html')
    rescue Capybara::ExpectationNotMet
      raise
    end
    begin
      expect(page).to have_content('Thank you')
    rescue
      save_screenshot('c.png')
    end
  end

  scenario 'finds elements' do
    find('#add-to-cart-sauce-labs-backpack').click
    find(:xpath, '/html/body/div/div[2]/button').click
    find(:id, 'checkout').click
    find(:button, 'Remove').click
    find(:field, 'first-name').set('Ana')
    find(:fillable_field, 'last-name').set('Lima')
    find(:link, 'Logout').click
    find(:link_or_button, 'Continue').click
    find_all('.inventory_item').each(&:hover)
    all('.inventory_item')[2].click
    first('.inventory_item_name').click
    page.first('.inventory_item_price').click
    within('.cart_list') { click_button 'Checkout' }
    within_element('#header_container') { click_button 'Open Menu' }
    page.has_css?('.cart_item')
    page.has_selector?('.cart_item')
    page.has_xpath?('//div[@class="cart_item"]')
    expect(page).to have_no_selector('.cart_item')
    expect(page).to have_no_xpath('//div[@class="cart_item"]')
    expect(page.has_css?('.cart_item')).to be(true)
    expect(find('.cart_item')).to be_truthy
  end

  scenario 'uses Selenium' do
    driver = page.driver.browser
    driver.manage.timeouts.implicit_wait = 10
    driver.find_element(:xpath, '//form/div[3]/input').click
    driver.find_element(css: '.title').click
    driver.find_element(id: 'login-button').click
    driver.find_element(class: 'login_logo').click
    driver.find_element(class_name: 'bot_column').click
    driver.find_element(name: 'user-name').click
    driver.find_element(link: 'About').click
    driver.find_element(link_text: 'Logout').click
    driver.find_element(partial_link_text: 'Log').click
    driver.find_elements(tag_name: 'button')[1].click
    expect(driver.title).to eq('Swag Labs')
  end

  ffeature 'focused feature' do
    fscenario 'runs alone' do
      expect(page).to have_css('.title')
    end
  end

  xfeature 'skipped feature' do
    xscenario 'is skipped' do
      expect(page).to have_css('.title')
    end
  end
end
