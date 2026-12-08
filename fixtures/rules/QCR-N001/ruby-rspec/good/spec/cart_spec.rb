# frozen_string_literal: true

RSpec.describe Cart do
  describe '#add' do
    it 'adds the onesie' do
      expect(Cart.new.add('sauce-labs-onesie').items.size).to eq(1)
    end

    it 'does not add an empty sku' do
      expect(Cart.new.add('').items.size).to eq(0)
    end
  end
end
