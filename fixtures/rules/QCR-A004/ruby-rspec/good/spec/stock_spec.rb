# frozen_string_literal: true

RSpec.describe Inventory do
  it 'warns about low stock' do
    inventory = Inventory.load
    aggregate_failures do
      expect(inventory.low_stock?('sauce-labs-onesie')).to be(true)
      expect(inventory.warnings).to include('sauce-labs-onesie is low on stock')
    end
  end
end
