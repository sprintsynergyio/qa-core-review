# frozen_string_literal: true

RSpec.describe Settings do
  after { ENV.delete('SHOP_API_HOST') }

  it 'reads the API host' do
    ENV['SHOP_API_HOST'] = 'https://staging.api.example.test'
    expect(Settings.api_host).to eq('https://staging.api.example.test')
  end
end
