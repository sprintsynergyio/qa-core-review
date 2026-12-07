# frozen_string_literal: true

RSpec.describe Price do
  it 'formats cents' do
    price = Price.new(29.99)
    expect(price.to_s).to eq('$29.99')
  end

  it 'formats a price' do # expect: QCR-D001
    price = Price.new(29.99)

    # the same check again
    expect(price.to_s).to eq('$29.99')
  end
end
