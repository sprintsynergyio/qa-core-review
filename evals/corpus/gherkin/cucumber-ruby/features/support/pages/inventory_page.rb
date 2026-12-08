class InventoryPage
  include RSpec::Matchers

  def initialize(page)
    @page = page
  end

  def expect_loaded
    expect(@page).to have_current_path('/inventory.html')
    expect(@page).to have_css('.title', text: 'Products')
  end

  def add(product)
    @page.find('.inventory_item', text: product).click_button('Add to cart')
  end

  def badge
    @page.all('.shopping_cart_badge').first&.text
  end

  def open_cart
    @page.find('.shopping_cart_link').click
  end
end
