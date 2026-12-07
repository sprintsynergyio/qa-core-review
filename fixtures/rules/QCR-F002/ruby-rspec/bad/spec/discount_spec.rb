# frozen_string_literal: true

RSpec.xdescribe Discount do # expect: QCR-F002
  it 'applies ten percent' do
    expect(Discount.apply(100, 'SAVE10')).to eq(90)
  end
end

RSpec.describe Coupon do
  pending 'stacks with a discount' do # expect: QCR-F002
    expect(Coupon.stackable?('SAVE10')).to be(true)
  end
end
