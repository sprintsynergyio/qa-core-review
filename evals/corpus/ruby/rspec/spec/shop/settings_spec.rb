# frozen_string_literal: true

require 'shop/settings'

RSpec.describe Shop::Settings do
  around do |example|
    ClimateControl.modify(SHOP_CURRENCY: 'USD') { example.run }
  end

  it 'reads the currency from the environment' do
    expect(described_class.currency).to eq('USD')
  end

  it 'falls back to the default API host' do
    ENV['SHOP_API_HOST'] = nil

    expect(described_class.api_host).to eq('https://api.example.test')
  end

  it 'uses the API host from the environment' do
    ENV['SHOP_API_HOST'] = 'https://staging.api.example.test'

    expect(described_class.api_host).to eq('https://staging.api.example.test')
  end

  it 'knows when the sale is on' do
    Timecop.freeze(Time.utc(2026, 11, 27, 12, 0, 0))

    expect(described_class.sale_active?).to be(true)
  end

  context 'with a frozen clock' do
    before { Timecop.freeze(Time.utc(2026, 12, 1)) }
    after { Timecop.return }

    it 'ends the sale after November' do
      expect(described_class.sale_active?).to be(false)
    end
  end

  it 'reads the feature flags from a file' do
    file = Tempfile.new(['flags', '.yml'])
    file.write("new_checkout: true\n")
    file.flush

    expect(described_class.flags(path: file.path)).to include('new_checkout' => true)
  end

  it 'reads the flags from a file it closes' do
    Tempfile.create(['flags', '.yml']) do |file|
      file.write("new_checkout: false\n")
      file.flush

      expect(described_class.flags(path: file.path)).to include('new_checkout' => false)
    end
  end

  it 'uses the tax rate constant' do
    stub_const('Shop::Settings::TAX_RATE', 0.0)

    expect(described_class.tax_for(100)).to eq(0.0)
  end
end
