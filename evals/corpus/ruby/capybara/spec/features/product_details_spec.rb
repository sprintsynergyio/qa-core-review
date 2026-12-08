# frozen_string_literal: true

RSpec.feature 'Product details' do
  background do
    login
    visit '/inventory-item.html?id=4'
  end

  scenario 'shows the name and price' do
    expect(page).to have_css('.inventory_details_name', text: 'Sauce Labs Backpack')
    expect(page).to have_css('.inventory_details_price', text: '$29.99')
  end

  scenario 'adds the product from the details page' do
    find('#inventory_item_container > div > div > div.inventory_details_desc_container > button').click

    expect_cart_count(1)
  end

  scenario 'goes back to the products' do
    click_button 'Back to products'

    expect(page).to have_current_path('/inventory.html')
  end

  scenario 'shows the product image' do
    image = find('img.inventory_details_img')

    expect(image[:alt]).to eq('Sauce Labs Backpack')
  end

  scenario 'shows a missing product' do
    visit '/inventory-item.html?id=999'

    expect(page).to have_content('ITEM NOT FOUND')
  end

  scenario 'shows the description' do
    within(:xpath, '//div[@class="inventory_details_desc_container"]') do
      expect(page).to have_content('carry.allTheThings()')
    end
  end
end
