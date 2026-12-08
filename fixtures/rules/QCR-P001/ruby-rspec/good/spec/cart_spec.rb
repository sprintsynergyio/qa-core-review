# frozen_string_literal: true

RSpec.describe Cart do
  it 'serialises the cart' do
    json = JSON.parse(Cart.new.add('sauce-labs-onesie').to_json)
    expect(json['items']).to eq(['sauce-labs-onesie'])
  end
end
