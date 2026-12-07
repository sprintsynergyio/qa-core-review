# frozen_string_literal: true

RSpec.fdescribe Checkout do # expect: QCR-F001
  it 'totals the cart' do
    expect(Checkout.new.total).to eq(0)
  end

  context 'with tax', focus: true do # expect: QCR-F001
    it 'adds the tax' do
      expect(Checkout.new(tax: 0.08).total_for(10)).to eq(10.8)
    end
  end
end
