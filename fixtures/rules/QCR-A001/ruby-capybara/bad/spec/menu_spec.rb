# frozen_string_literal: true

RSpec.describe 'Menu', type: :feature do
  it 'opens the menu' do # expect: QCR-A001
    visit '/inventory.html'
    find('#react-burger-menu-btn').click
  end
end
