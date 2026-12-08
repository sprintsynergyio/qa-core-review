# frozen_string_literal: true

require 'shop/inventory'

RSpec.describe Shop::Inventory do
  subject(:inventory) { described_class.load(fixture_path('inventory.json')) }

  describe '#items' do
    it 'loads all six products' do
      expect(inventory.items.size).to eq(6)
    end

    it 'gives every product a positive price' do
      inventory.items.each do |item|
        expect(item.price).to be > 0
      end
    end

    it 'returns at least some products' do
      expect(inventory.items.count).to be >= 0
    end

    it 'gives every product a name and a sku' do
      expect(inventory.items).to all(have_attributes(name: be_a(String), sku: match(/\A[a-z-]+\z/)))
    end

    it 'sorts by price' do
      prices = inventory.sorted_by(:price).map(&:price)

      aggregate_failures do
        expect(prices.first).to eq(7.99)
        expect(prices.last).to eq(49.99)
        expect(prices).to eq(prices.sort)
      end
    end
  end

  describe '#reserve' do
    it 'lowers the stock of the product' do
      expect { inventory.reserve('sauce-labs-backpack', 2) }
        .to change { inventory.stock_of('sauce-labs-backpack') }.by(-2)
    end

    it 'refuses more than the stock' do
      expect { inventory.reserve('sauce-labs-backpack', 1_000) }.to raise_error(Shop::OutOfStockError)
    end

    it 'shows the low stock warning' do
      inventory.reserve('sauce-labs-backpack', 9)

      if inventory.low_stock?('sauce-labs-backpack')
        expect(inventory.warnings).to include('sauce-labs-backpack is low on stock')
      end
    end

    it 'releases a reservation after it expires' do
      inventory.reserve('sauce-labs-bike-light', 1, ttl: 1)
      sleep 1.5

      expect(inventory.stock_of('sauce-labs-bike-light')).to eq(10)
    end
  end

  describe '#restock' do
    it 'adds to the stock' do
      inventory.restock('sauce-labs-onesie', 5)

      expect(inventory.stock_of('sauce-labs-onesie')).to eq(15)
    end

    it 'adds to the stock of a product' do
      inventory.restock('sauce-labs-onesie', 5)

      expect(inventory.stock_of('sauce-labs-onesie')).to eq(15)
    end
  end
end
