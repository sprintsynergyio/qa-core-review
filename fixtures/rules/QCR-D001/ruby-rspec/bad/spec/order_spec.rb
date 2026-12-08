# frozen_string_literal: true

RSpec.describe Order do
  it 'is placed' do
    expect(Order.new(total: 1).place!.state).to eq(:placed)
  end

  it 'is placed' do # expect: QCR-D001
    expect(Order.new(total: 2).place!.placed_at).not_to be_nil
  end
end
