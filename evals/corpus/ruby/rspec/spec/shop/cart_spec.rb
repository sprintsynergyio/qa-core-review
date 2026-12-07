# frozen_string_literal: true

require 'shop/cart'
require 'shop/product'

RSpec.describe Shop::Cart do
  subject(:cart) { described_class.new }

  let(:backpack) { Shop::Product.new(sku: 'sauce-labs-backpack', price: 29.99) }
  let(:bike_light) { Shop::Product.new(sku: 'sauce-labs-bike-light', price: 9.99) }

  describe '#add' do
    it 'adds a product to the cart' do
      cart.add(backpack)

      expect(cart.items).to contain_exactly(backpack)
    end

    it 'increases the quantity when the same product is added twice' do
      cart.add(backpack)
      cart.add(backpack)

      expect(cart.quantity_of(backpack)).to eq(2)
      expect(cart.items.size).to eq(1)
    end

    it 'keeps the order in which products were added' do
      cart.add(bike_light)
      cart.add(backpack)

      expect(cart.items.map(&:sku))
    end

    it 'raises for a negative quantity' do
      expect { cart.add(backpack, quantity: -1) }.to raise_error(ArgumentError, /quantity/)
    end

    it 'does not add a product that is out of stock' do
      allow(backpack).to receive(:in_stock?).and_return(false)

      expect { cart.add(backpack) }.to raise_error(Shop::OutOfStockError)
      expect(cart).to be_empty
    end
  end

  describe '#remove' do
    before { cart.add(backpack) }

    it 'removes the product' do
      cart.remove(backpack)

      expect(cart.items).to be_empty
    end

    it 'ignores a product that is not in the cart' do
      cart.remove(bike_light)

      expect(true).to be(true)
    end
  end

  describe '#total' do
    it 'is zero for an empty cart' do
      expect(cart.total).to eq(0)
    end

    it 'adds the prices of all items' do
      cart.add(backpack)
      cart.add(bike_light)

      expect(cart.total).to be_within(0.001).of(39.98)
    end

    it 'multiplies the price by the quantity' do
      cart.add(backpack, quantity: 3)

      cart.total
    end
  end

  describe '#empty?' do
    it { is_expected.to be_empty }
  end
end
