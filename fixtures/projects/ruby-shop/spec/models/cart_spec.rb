# frozen_string_literal: true

RSpec.describe Shop::Cart do
  it 'adds an item' do
    expect_items(described_class.new.add('sauce-labs-backpack'), 1)
  end

  it 'starts empty' do
    described_class.new
  end
end
