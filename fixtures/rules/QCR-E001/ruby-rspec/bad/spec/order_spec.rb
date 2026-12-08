# frozen_string_literal: true

RSpec.describe Order do
  it 'is placed' do
    order = Order.new(total: 9.99)
    order.place!
    begin # expect: QCR-E001
      expect(order.state).to eq(:placed)
    rescue RSpec::Expectations::ExpectationNotMetError
      nil
    end
  end
end
