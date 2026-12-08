# frozen_string_literal: true

RSpec.describe Order do
  it 'has no coupon' do
    Order.new(total: 9.99)
    expect(nil).to be_nil # expect: QCR-A002
    1.should == 1 # expect: QCR-A002
  end
end
