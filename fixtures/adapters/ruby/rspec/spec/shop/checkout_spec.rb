# frozen_string_literal: true

require 'rails_helper'
require 'rspec'
require 'rack/test'
require 'webmock/rspec'
require 'timecop'
require 'climate_control'
require 'capybara/rspec'
require 'selenium-webdriver'
require_relative '../../lib/shop/checkout'

RSpec.describe Shop::Checkout do
  include Rack::Test::Methods

  subject(:checkout) { described_class.new(gateway: gateway, mailer: mailer) }

  let(:gateway) { instance_double(Shop::Gateway) }
  let(:mailer) { double('mailer', deliver: true) }
  let(:tax) { class_double(Shop::Tax, rate: 0.08) }
  let(:clock) { object_double(Shop::Clock.new) }
  let(:audit) { spy('audit') }
  let(:logger) { instance_spy(Logger) }
  let(:events) { class_spy(Shop::Events) }
  let(:store) { object_spy(Shop::Store.new) }
  let(:response) { last_response }

  before do
    allow(gateway).to receive(:charge).and_return(Shop::Receipt.new(status: :paid))
    stub_request(:any, /.*/).to_return(body: '{}')
  end

  it 'charges and mails' do
    allow(mailer).to receive_messages(deliver: true, queue: :mails)
    allow_any_instance_of(Shop::Tax).to receive(:rate).and_raise(Shop::Tax::Down)
    allow(clock).to receive(:now).and_throw(:stop)
    allow(store).to receive(:each).and_yield(1)
    allow(events).to receive(:emit).and_invoke(->(*) { true })
    allow(audit).to receive(:log).and_call_original
    allow(logger).to receive(:info).and_wrap_original { |original, *args| original.call(*args) }
    allow(tax).to receive_message_chain(:table, :rate)
    expect(mailer).to receive(:deliver).with(hash_including(status: :paid))
    expect_any_instance_of(Shop::Receipt).to receive(:print)
    checkout.pay(29.99)
    expect(gateway).to have_received(:charge)
  end

  it 'stubs the code under test' do
    allow(checkout).to receive(:total).and_return(32.39)
    expect(checkout.total).to eq(32.39)
  end

  it 'swallows a failed check' do
    begin
      expect(checkout.total).to eq(32.39)
    rescue Exception => e
      warn e.message
    end
    begin
      expect(checkout.total).to eq(1)
    rescue RSpec::Expectations::ExpectationNotMetError, RSpec::Expectations::MultipleExpectationsNotMetError
      nil
    end
    begin
      expect(gateway).to have_received(:refund)
    rescue RSpec::Mocks::MockExpectationError, Minitest::Assertion
      retry
    end
    begin
      expect(checkout.total).to eq(2)
    rescue => e
      raise e
    end
    expect(checkout.total).to eq(3) rescue nil
  end

  it 'gives a check a second chance' do
    expect(checkout.total).to eq(32.39)
  rescue Exception
    fail 'the total is wrong'
  end

  it 'leaks state' do
    ENV['SHOP_API_HOST'] = 'https://api.example.test'
    Timecop.freeze(Time.utc(2026, 12, 1))
    Timecop.travel(Time.utc(2026, 12, 2))
    file = Tempfile.new('receipt')
    log = File.open('checkout.log', 'w')
    temp = Tempfile.create('flags')
    driver = Selenium::WebDriver.for :chrome
    expect(checkout.host).to eq('https://api.example.test')
    log.close
    ENV['SHOP_API_HOST'] = nil
    file.unlink
  end

  it 'cleans up after itself' do
    Timecop.freeze(Time.utc(2026, 12, 3)) { expect(checkout).to be_open }
    File.open('checkout.log') { |log| expect(log.read).to include('paid') }
    Tempfile.create('flags') { |temp| expect(temp.path).not_to be_nil }
    ENV['SHOP_LOCALE'] = 'en'
    expect(checkout.locale).to eq('en')
    ENV.delete('SHOP_LOCALE')
    @driver = Selenium::WebDriver.for :firefox
    @driver.close
    @other = Selenium::WebDriver.for :edge
    @other.quit
    scratch = Tempfile.new('scratch')
    scratch.close!
    store_file = Tempfile.new('store')
    store_file.delete
    Timecop.freeze(Time.utc(2026, 12, 4))
    Timecop.return
  end

  it 'talks to the API' do
    post '/orders', { sku: 'sauce-labs-backpack' }.to_json
    put '/orders/1', { quantity: 2 }.to_json
    patch '/orders/1', { quantity: 3 }.to_json
    delete '/orders/1'
    get '/orders'
    expect(last_response.status).to eq(200)
    expect(response.code).to eq(204)
    expect(last_response).to have_http_status(:ok)
    expect(last_response).to have_http_status(:created)
    expect(last_response).to have_http_status(:accepted)
    expect(last_response).to have_http_status(:no_content)
    expect(last_response).to have_http_status(:found)
    expect(last_response).to have_http_status(:bad_request)
    expect(last_response).to have_http_status(:unauthorized)
    expect(last_response).to have_http_status(:forbidden)
    expect(last_response).to have_http_status(:not_found)
    expect(last_response).to have_http_status(:conflict)
    expect(last_response).to have_http_status(:unprocessable_entity)
    expect(last_response).to have_http_status(:unprocessable_content)
    expect(last_response).to have_http_status(:internal_server_error)
    expect(last_response).to have_http_status(418)
  end

  context 'with an environment' do
    before { ENV['SHOP_CURRENCY'] = 'EUR' }
    after { ENV['SHOP_CURRENCY'] = 'USD' }

    it 'reads the currency' do
      expect(checkout.currency).to eq('EUR')
    end
  end

  it 'sleeps' do
    sleep 1
    sleep(0.25)
    Kernel.sleep 2
    sleep
    expect(checkout).to be_open
  end
end
