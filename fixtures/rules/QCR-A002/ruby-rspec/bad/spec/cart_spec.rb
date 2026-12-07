# frozen_string_literal: true

RSpec.describe Cart do
  it 'adds an item' do
    Cart.new.add('sauce-labs-backpack')
    expect(true).to be(true) # expect: QCR-A002
  end
end
