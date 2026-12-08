# frozen_string_literal: true

RSpec.describe Checkout do
  subject(:checkout) { described_class.new(gateway: gateway) }

  let(:gateway) { instance_double(PaymentGateway) }

  it 'returns the receipt of the gateway' do
    allow(gateway).to receive(:charge).and_return(Receipt.new(status: :paid))
    expect(checkout.pay(32.39).status).to eq(:paid)
  end
end
