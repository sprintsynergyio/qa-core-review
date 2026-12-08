# frozen_string_literal: true

RSpec.describe Checkout, focus: false do
  it 'totals an empty cart' do
    expect(Checkout.new.total_for(0)).to eq(0)
  end
end
