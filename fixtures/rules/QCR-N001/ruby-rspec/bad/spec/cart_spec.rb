# frozen_string_literal: true

RSpec.describe Cart do
  describe '#add' do # expect: QCR-N001
    it 'adds the backpack' do
      expect(Cart.new.add('sauce-labs-backpack').items.size).to eq(1)
    end

    it 'adds two products' do
      expect(Cart.new.add('a').add('b').items.size).to eq(2)
    end
  end
end
