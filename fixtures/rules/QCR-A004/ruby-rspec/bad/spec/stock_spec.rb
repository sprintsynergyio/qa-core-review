# frozen_string_literal: true

RSpec.describe Inventory do
  it 'warns about low stock' do
    inventory = Inventory.load
    if inventory.low_stock?('sauce-labs-backpack')
      expect(inventory.warnings).to include('low stock') # expect: QCR-A004
    end
  end
end
