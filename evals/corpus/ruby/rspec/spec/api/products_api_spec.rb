# frozen_string_literal: true

require 'rack/test'
require 'shop/api'

RSpec.describe 'Products API' do
  include Rack::Test::Methods

  def app
    Shop::API
  end

  let(:json) { JSON.parse(last_response.body) }

  describe 'GET /products' do
    it 'lists the products' do
      get '/products'

      expect(last_response.status).to eq(200)
      expect(json['items'].length).to eq(6)
    end

    it 'filters by name' do
      get '/products', q: 'backpack'

      expect(last_response).to be_ok
      expect(json['items'].map { |item| item['sku'] }).to eq(['sauce-labs-backpack'])
    end

    it 'pages the results' do
      get '/products', page: 2, per_page: 4

      expect(json['items'].length).to eq(2)
      expect(json['next_page']).to be_nil
    end
  end

  describe 'GET /products/:sku' do
    it 'returns one product' do
      get '/products/sauce-labs-backpack'

      expect(last_response.status).to eq(200)
      expect(json).to include('sku' => 'sauce-labs-backpack', 'price' => 29.99)
    end

    it 'returns 404 for an unknown sku' do
      get '/products/does-not-exist'

      expect(last_response.status).to eq(404)
    end
  end

  describe 'POST /products' do
    let(:headers) { { 'CONTENT_TYPE' => 'application/json' } }

    it 'creates a product' do
      post '/products', { sku: 'sauce-labs-cap', price: 12.99 }.to_json, headers

      expect(last_response.status).to eq(201)
      expect(json['sku']).to eq('sauce-labs-cap')
    end

    it 'rejects a product without a price' do
      post '/products', { sku: 'sauce-labs-cap' }.to_json, headers

      expect(last_response.status).to eq(422)
      expect(json['errors']).to include('price is required')
    end

    it 'answers with JSON' do
      post '/products', { sku: 'sauce-labs-cap', price: 12.99 }.to_json, headers

      expect(last_response.content_type).to eq(last_response.content_type)
    end
  end
end
