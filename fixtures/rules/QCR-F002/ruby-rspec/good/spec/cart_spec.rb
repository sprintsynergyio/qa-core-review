# frozen_string_literal: true

RSpec.describe Cart do
  it 'merges two carts' do
    skip 'merging needs Ruby 3.3' if RUBY_VERSION < '3.3'
    expect(Cart.new.merge(Cart.new.add('x')).items).to eq(['x'])
  end
end
