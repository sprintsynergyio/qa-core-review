# frozen_string_literal: true

RSpec.describe Settings do
  it 'reads the API host' do
    ENV['SHOP_API_HOST'] = 'https://api.example.test' # expect: QCR-C001
    expect(Settings.api_host).to eq('https://api.example.test')
  end
end
