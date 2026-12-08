# frozen_string_literal: true

RSpec.describe Cart do
  xit 'merges two carts' do # expect: QCR-F002
    expect(Cart.new.merge(Cart.new).items).to be_empty
  end

  it 'splits a cart' # expect: QCR-F002
end
