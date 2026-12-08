# frozen_string_literal: true

RSpec.feature 'Inventory' do
  background { login }

  scenario 'shows six products' do
    expect(page).to have_css('.inventory_item', count: 6)
  end

  scenario 'shows the backpack price' do
    within('.inventory_item', text: 'Sauce Labs Backpack') do
      expect(page).to have_css('.inventory_item_price', text: '$29.99')
    end
  end

  scenario 'opens the product details' do
    click_link 'Sauce Labs Backpack'

    expect(page).to have_current_path(/inventory-item\.html\?id=4/)
    expect(page).to have_button('Add to cart')
  end

  scenario 'adds the fourth product to the cart' do
    all('.inventory_item')[3].click_button('Add to cart')

    expect_cart_count(1)
  end

  scenario 'adds the first product to the cart' do
    find(:xpath, '/html/body/div/div/div/div[2]/div/div/div/div[1]/div[2]/div[2]/button').click

    expect_cart_count(1)
  end

  scenario 'shows a price for every product' do
    all('.inventory_item_price').each do |price|
      expect(price.text).to match(/\A\$\d+\.\d{2}\z/)
    end
  end

  fscenario 'sorts by price from low to high' do
    select 'Price (low to high)', from: 'product_sort_container'

    prices = all('.inventory_item_price').map { |price| price.text.delete('$').to_f }
    expect(prices).to eq(prices.sort)
  end

  scenario 'sorts by name from Z to A' do
    find('[data-test="product-sort-container"]').select('Name (Z to A)')

    expect(first('.inventory_item_name')).to have_text('Test.allTheThings() T-Shirt (Red)')
  end
end
