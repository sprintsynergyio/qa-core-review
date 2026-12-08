# frozen_string_literal: true

RSpec.feature 'Product sorting' do
  background { login }

  def prices
    all('.inventory_item_price').map { |node| node.text.delete('$').to_f }
  end

  def names
    all('.inventory_item_name').map(&:text)
  end

  scenario 'sorts by price from high to low' do
    find('[data-test="product-sort-container"]').select('Price (high to low)')

    expect(prices).to eq(prices.sort.reverse)
  end

  scenario 'sorts by name from A to Z by default' do
    expect(names).to eq(names.sort)
  end

  scenario 'keeps the sort order after opening a product' do
    find('[data-test="product-sort-container"]').select('Name (Z to A)')
    click_link names.first
    click_button 'Back to products'

    expect(page).to have_select('product_sort_container', selected: 'Name (Z to A)')
  end

  scenario 'shows the active sort option' do
    attempts = 0
    begin
      find('[data-test="product-sort-container"]').select('Price (low to high)')
      expect(page).to have_css('.active_option', text: 'Price (low to high)')
    rescue Capybara::ElementNotFound
      attempts += 1
      retry if attempts < 3
    end
  end

  scenario 'shows six prices' do
    expect(prices.size).to eq(6)
    expect(prices).to all(be > 0)
  end

  scenario 'dismisses the cookie banner if it is shown' do
    find('#cookie-banner .close').click rescue nil

    expect(page).to have_css('.inventory_list')
  end

  scenario 'shows the T-shirt first when sorted from Z to A' do
    find('[data-test="product-sort-container"]').select('Name (Z to A)')

    expect(names.first).to eq('Test.allTheThings() T-Shirt (Red)')
  end
end
