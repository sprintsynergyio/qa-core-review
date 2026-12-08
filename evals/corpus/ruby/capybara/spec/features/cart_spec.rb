# frozen_string_literal: true

RSpec.feature 'Cart' do
  background do
    login
    add_to_cart('sauce-labs-backpack')
    find('.shopping_cart_link').click
  end

  scenario 'lists the added product' do
    within('.cart_list') do
      expect(page).to have_css('.cart_item', count: 1)
      expect(page).to have_content('Sauce Labs Backpack')
    end
  end

  scenario 'shows the quantity' do
    expect(find('.cart_quantity').text).to eq('1')
  end

  scenario 'removes the product' do
    click_button 'Remove'

    expect(page).to have_no_css('.cart_item')
  end

  scenario 'keeps the product after a reload' do
    visit current_path

    expect(page.has_css?('.cart_item'))
  end

  scenario 'continues shopping' do
    click_button 'Continue Shopping'

    expect(page).to have_current_path('/inventory.html')
  end

  scenario 'shows the product name and the badge' do
    expect(page.has_content?('Sauce Labs Backpack')).to be true
    expect_cart_count(1)
  end

  scenario 'removes the product from the cart' do
    click_button 'Remove'

    expect(page).to have_no_css('.cart_item')
  end
end
