# frozen_string_literal: true

RSpec.describe Inventory do
  it 'prices every item' do
    items = Inventory.load.items
    expect(items.size).to eq(6)
    items.each { |item| expect(item.price).to be > 0 }
  end
end
