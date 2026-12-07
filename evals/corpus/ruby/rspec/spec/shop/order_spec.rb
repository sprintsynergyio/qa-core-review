# frozen_string_literal: true

require 'shop/order'

RSpec.describe Shop::Order do
  subject(:order) { described_class.new(customer: customer, lines: lines) }

  let(:customer) { Shop::Customer.new(email: 'standard_user@example.test') }
  let(:lines) { [Shop::Line.new(sku: 'sauce-labs-onesie', price: 7.99, quantity: 2)] }

  it_behaves_like 'a priced item' do
    let(:item) { order }
  end

  it { is_expected.to be_valid }
  it { is_expected.not_to be_paid }

  describe '#total' do
    it 'sums the lines' do
      expect(order.total).to eq(15.98)
    end

    specify 'old style expectations still work' do
      order.total.should == 15.98
    end

    it 'adds shipping for a total under the free shipping limit' do
      order.shipping = Shop::Shipping.standard

      expect(order.total).to eq(15.98 + 4.99)
    end
  end

  describe '#place!' do
    it 'moves the order to placed' do
      order.place!

      expect(order.state).to eq(:placed)
      expect(order.placed_at).not_to be_nil
    end

    it 'cannot be placed twice' do
      order.place!

      expect { order.place! }.to raise_error(Shop::Order::InvalidTransition)
    end

    it 'records the time it was placed' do
      order.place!
      order.reload
    end

    context 'without lines' do
      let(:lines) { [] }

      it 'is not valid' do
        expect(order).not_to be_valid
        expect(order.errors[:lines]).to include("can't be blank")
      end
    end
  end

  describe '#to_h' do
    it 'serialises the order for the API' do
      expect(order.to_h).to match_snapshot('order_to_h')
    end

    it 'includes the customer email' do
      expect(order.to_h[:customer]).to include(email: 'standard_user@example.test')
    end
  end
end
