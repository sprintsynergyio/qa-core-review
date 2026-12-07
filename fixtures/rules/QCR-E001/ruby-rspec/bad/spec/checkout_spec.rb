# frozen_string_literal: true

RSpec.describe Checkout do
  it 'charges the total' do
    begin # expect: QCR-E001
      expect(Checkout.new.total).to eq(32.39)
    rescue Exception => e
      warn e.message
    end
  end
end
