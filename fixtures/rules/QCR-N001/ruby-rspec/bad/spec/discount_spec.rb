# frozen_string_literal: true

RSpec.describe Discount do # expect: QCR-N001
  it 'applies ten percent' do
    expect(Discount.apply(100, 'SAVE10')).to eq(90)
  end

  it 'applies twenty percent' do
    expect(Discount.apply(100, 'SAVE20')).to eq(80)
  end
end
