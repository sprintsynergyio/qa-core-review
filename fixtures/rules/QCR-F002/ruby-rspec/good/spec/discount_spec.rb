# frozen_string_literal: true

RSpec.describe Discount, skip: false do
  it 'applies twenty percent' do
    expect(Discount.apply(100, 'SAVE20')).to eq(80)
  end
end
