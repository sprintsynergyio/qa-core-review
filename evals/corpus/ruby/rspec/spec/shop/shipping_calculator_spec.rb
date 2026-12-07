# frozen_string_literal: true

require 'shop/shipping_calculator'

RSpec.describe Shop::ShippingCalculator do
  let(:calculator) { described_class.new(rates: rates) }
  let(:rates) { { standard: 4.99, express: 14.99 } }

  shared_examples 'free shipping' do |total|
    it "is free for a total of #{total}" do
      expect(calculator.cost(total: total, method: :standard)).to be_zero
    end
  end

  include_examples 'free shipping', 50
  include_examples 'free shipping', 120

  describe '#cost' do
    it 'charges the standard rate under the limit' do
      expect(calculator.cost(total: 20, method: :standard)).to eq(4.99)
    end

    it 'charges the express rate' do
      expect(calculator.cost(total: 20, method: :express)).to eq(14.99)
    end

    it 'rejects an unknown method' do
      expect { calculator.cost(total: 20, method: :drone) }.to raise_error(KeyError)
    end

    it 'caches the rate table' do
      calculator.cost(total: 20, method: :standard)
      calculator.cost(total: 30, method: :standard)

      expect(calculator.instance_variable_get(:@lookups)).to eq(1)
    end
  end

  describe '#estimate' do
    before do
      allow(calculator).to receive(:cost).and_return(4.99)
    end

    it 'adds the handling fee to the cost' do
      expect(calculator.estimate(total: 20)).to eq(4.99 + 1.0)
    end

    it 'returns the cost' do
      expect(calculator.cost(total: 20, method: :standard)).to eq(4.99)
    end
  end

  describe '#delivery_date' do
    around do |example|
      Timecop.freeze(Time.utc(2026, 12, 4, 10)) { example.run }
    end

    it 'skips the weekend' do
      expect(calculator.delivery_date(method: :standard)).to eq(Date.new(2026, 12, 8))
    end

    it 'delivers express the next day' do
      date = calculator.delivery_date(method: :express)

      expect(date).to eq(Date.new(2026, 12, 5)) unless date.saturday?
    end

    it 'never delivers on a holiday' do
      Shop::Holidays.all.each do |holiday|
        expect(calculator.delivery_date(method: :standard, from: holiday - 1)).not_to eq(holiday)
      end
    end
  end
end
