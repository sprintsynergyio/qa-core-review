# frozen_string_literal: true

RSpec.describe Order do
  it 'is placed' do
    expect(Order.new(total: 3).place!.state).to eq(:placed)
  end

  it 'is paid' do
    expect(Order.new(total: 3).pay!.state).to eq(:paid)
  end
end
