# frozen_string_literal: true

RSpec.describe Cart do
  %w[sauce-labs-onesie sauce-labs-bike-light].each do |sku|
    it "adds #{sku}" do
      cart = Cart.new.add(sku)
      expect(cart.items).to eq([sku])
    end
  end
end
