# frozen_string_literal: true

RSpec.shared_context 'with a backpack in the cart' do
  background do
    login
    add_to_cart('sauce-labs-backpack')
  end
end

RSpec.feature 'Purchase flow', :aggregate_failures do
  include_context 'with a backpack in the cart'

  scenario 'buys one product' do
    visit '/cart.html'
    click_button 'Checkout'
    fill_in 'first-name', with: 'Ana'
    fill_in 'last-name', with: 'Lima'
    fill_in 'postal-code', with: '12345'
    click_button 'Continue'
    click_button 'Finish'

    expect(page).to have_css('.complete-header', text: 'Thank you for your order!')
    expect(page).to have_no_css('.shopping_cart_badge')
  end

  scenario 'buys two products' do
    add_to_cart('sauce-labs-bike-light')
    visit '/cart.html'
    click_button 'Checkout'
    fill_in 'first-name', with: 'Ana'
    fill_in 'last-name', with: 'Lima'
    fill_in 'postal-code', with: '12345'
    click_button 'Continue'

    expect(page).to have_css('.summary_subtotal_label', text: 'Item total: $39.98')
  end

  context 'with a slow network' do
    scenario 'still shows the overview' do
      visit '/checkout-step-two.html'
      sleep(3)
      click_button 'Finish'
    end
  end

  %w[standard_user performance_glitch_user].each do |user|
    scenario "#{user} can open the cart" do
      visit '/'
      login(user)
      find('.shopping_cart_link').click

      expect(page).to have_current_path('/cart.html')
    end
  end
end
