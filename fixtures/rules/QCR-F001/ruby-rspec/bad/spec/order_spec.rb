# frozen_string_literal: true

RSpec.describe Order do
  it 'is placed', :focus do # expect: QCR-F001
    expect(Order.new(total: 1).place!.state).to eq(:placed)
  end

  focus 'is paid' do # expect: QCR-F001
    expect(Order.new(total: 2).pay!.state).to eq(:paid)
  end
end
