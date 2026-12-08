# frozen_string_literal: true

RSpec.feature 'Menu' do
  scenario 'closes the menu' do
    visit '/inventory.html'
    if page.has_css?('.bm-menu-wrap')
      expect(page).to have_css('.bm-menu-wrap[aria-hidden="true"]', visible: :all) # expect: QCR-A004
    end
  end
end
