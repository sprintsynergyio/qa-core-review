# frozen_string_literal: true

RSpec.describe Shipping do
  it 'charges standard shipping' do
    expect(Shipping.cost(:ground)).to eq(5.99)
  end

  it 'shows an error for an unknown method' do
    expect(Shipping.quote(:drone).message).to eq('Unknown shipping method')
  end
end
