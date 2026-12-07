# frozen_string_literal: true

RSpec.describe Price do
  it 'formats cents' do
    price = Price.new(7.99)
    expect(price.to_s).to eq('$7.99')
  end

  it 'formats whole dollars' do
    price = Price.new(8)
    expect(price.to_s).to eq('$8.00')
  end
end
