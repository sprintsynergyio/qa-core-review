# frozen_string_literal: true

RSpec.describe Discount do
  it 'applies ten percent' do
    expect(Discount.apply(200, 'SAVE10')).to eq(180)
  end

  it 'rejects an unknown code' do
    expect { Discount.apply(100, 'NOPE') }.to raise_error(Discount::Unknown)
  end
end
