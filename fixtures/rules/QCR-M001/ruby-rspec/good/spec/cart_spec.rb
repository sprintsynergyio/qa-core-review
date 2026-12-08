# frozen_string_literal: true

RSpec.describe Cart do
  subject(:cart) { described_class.new(tax: tax) }

  let(:tax) { instance_double(TaxTable, rate: 0.1) }

  it 'returns the total with tax' do
    cart.add(Product.new(price: 10))
    expect(cart.total).to eq(11)
  end
end
