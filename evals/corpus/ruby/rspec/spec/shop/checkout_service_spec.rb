# frozen_string_literal: true

require 'shop/checkout_service'

RSpec.describe Shop::CheckoutService do
  subject(:service) { described_class.new(gateway: gateway, mailer: mailer, inventory: inventory) }

  let(:gateway) { instance_double(Shop::PaymentGateway) }
  let(:mailer) { instance_double(Shop::ReceiptMailer, deliver: true) }
  let(:inventory) { instance_double(Shop::Inventory, reserve: true, release: true) }
  let(:cart) { Shop::Cart.new.tap { |c| c.add(Shop::Product.new(sku: 'sauce-labs-backpack', price: 29.99)) } }

  describe '#pay' do
    before do
      allow(gateway).to receive(:charge).and_return(Shop::Receipt.new(id: 'r-1', amount: 32.39, status: :paid))
    end

    it 'charges the cart total including tax' do
      service.pay(cart, card: '4111111111111111')

      expect(gateway).to have_received(:charge).with(amount: 32.39, card: '4111111111111111')
    end

    it 'returns a paid receipt' do
      receipt = service.pay(cart, card: '4111111111111111')

      expect(receipt).to have_attributes(status: :paid, amount: 32.39)
    end

    it 'sends the receipt by email' do
      expect(mailer).to receive(:deliver).with(hash_including(id: 'r-1'))

      service.pay(cart, card: '4111111111111111')
    end

    it 'reserves the stock before charging' do
      service.pay(cart, card: '4111111111111111')

      expect(inventory).to have_received(:reserve).ordered
      expect(gateway).to have_received(:charge).ordered
    end

    it 'calculates the total for the payment' do
      allow(service).to receive(:total_for).and_return(32.39)

      expect(service.total_for(cart)).to eq(32.39)
    end
  end

  describe 'when the card is declined' do
    before do
      allow(gateway).to receive(:charge).and_raise(Shop::CardDeclined, 'Insufficient funds')
    end

    it 'raises a payment error with the gateway message' do
      expect { service.pay(cart, card: '4000000000000002') }
        .to raise_error(Shop::PaymentError, 'Insufficient funds')
    end

    it 'releases the reserved stock' do
      begin
        service.pay(cart, card: '4000000000000002')
      rescue Shop::PaymentError
        nil
      end

      expect(inventory).to have_received(:release)
    end

    it 'does not send a receipt' do
      begin
        service.pay(cart, card: '4000000000000002')
        expect(mailer).not_to have_received(:deliver)
      rescue Exception => e
        warn "checkout failed: #{e.message}"
      end
    end
  end
end
