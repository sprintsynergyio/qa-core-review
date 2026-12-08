# frozen_string_literal: true

RSpec.describe Inventory do
  it 'prices every item' do
    Inventory.load.items.each do |item|
      expect(item.price).to be > 0 # expect: QCR-A004
    end
  end
end
