# frozen_string_literal: true

require 'spec_helper'
require 'shop/cart'

RSpec.describe Shop::Cart, '#add' do
  subject(:cart) { described_class.new }

  let(:backpack) { Shop::Product.new(sku: 'sauce-labs-backpack', price: 29.99) }
  let!(:catalog) { Shop::Catalog.load }

  before { cart.clear }
  before(:each) { catalog.reset }
  prepend_before(:example) { cart.currency = 'USD' }
  append_before(:all) { Shop::Catalog.warm }
  before(:context) { Shop::Catalog.index }
  after { cart.clear }
  prepend_after(:each) { catalog.reset }
  append_after(:all) { Shop::Catalog.cool }
  around { |example| example.run }

  it 'adds a product' do
    cart.add(backpack)
    expect(cart.items).to eq([backpack])
    expect(cart.items).to eql([backpack])
    expect(cart.items.first).to equal(backpack)
    expect(cart.items).to match_array([backpack])
    expect(cart.items).to contain_exactly(backpack)
    expect(cart.items).to include(backpack)
    expect(cart.items.size).to be(1)
  end

  specify 'totals the cart' do
    cart.add(backpack)
    expect(cart.total).to be_within(0.01).of(29.99)
    expect(cart.total).to be_between(29, 30)
    expect(cart.total).to be_positive
    expect(cart.discount).not_to be_negative
    expect(cart.tax).to be_zero
    expect(cart.total).to be > 29
    expect(cart.total).to be >= 29.99
    expect(cart.total).to be < 30
    expect(cart.total).to be <= 29.99
    expect(cart.total).to be == 29.99
    expect(cart.items.length).to be >= 0
    expect(cart.items.count).to_not be < 0
  end

  example 'describes the cart' do
    expect(cart.to_s).to start_with('Cart')
    expect(cart.to_s).to end_with('items')
    expect(cart.to_s).to match(/Cart/)
    expect(cart).to have_attributes(currency: 'USD')
    expect(cart.items).to all(be_a(Shop::Product))
    expect(cart.total).to satisfy { |total| total >= 0 }
    expect(cart.total).to be_an(Float)
    expect(cart).to be_kind_of(Shop::Cart)
    expect(cart).to be_a_kind_of(Object)
    expect(cart).to be_instance_of(Shop::Cart)
    expect(cart).to be_an_instance_of(Shop::Cart)
    expect(cart).to respond_to(:add)
  end

  it 'checks truth and nothing' do
    expect(cart.empty?).to be_truthy
    expect(cart.locked?).to be_falsey
    expect(cart.frozen?).to be_falsy
    expect(cart.coupon).to be_nil
    expect(cart).to be_empty
    expect(cart.items)
  end

  it 'changes, raises, throws and prints' do
    expect { cart.add(backpack) }.to change { cart.items.size }.by(1)
    expect { cart.add(nil) }.to raise_error(ArgumentError)
    expect { cart.add(-1) }.to raise_exception(RangeError)
    expect { cart.checkout! }.to throw_symbol(:empty)
    expect { cart.print }.to output(/Cart/).to_stdout
  end

  it { is_expected.to be_empty }
  it { should be_empty }
  it { should_not be_locked }
  its(:currency) { is_expected.to eq('USD') }

  it 'uses the old should syntax' do
    cart.total.should == 0
    cart.items.should_not include(backpack)
    cart.total.should
  end

  it 'serialises to a snapshot' do
    expect(cart.to_h).to match_snapshot('cart')
  end

  it 'uses a money helper' do
    expect_cents(build_money(1.5), 150)
  end

  it 'checks every item' do
    cart.items.each { |item| expect(item.price).to be > 0 }
    cart.items.each_with_index { |item, index| expect(item.position).to eq(index) }
    cart.items.each_with_object([]) { |item, seen| expect(seen).not_to include(item) }
    { a: 1 }.each_pair { |_key, value| expect(value).to eq(1) }
    cart.items.each_slice(2) { |pair| expect(pair.size).to be <= 2 }
    cart.items.map { |item| expect(item.sku).not_to be_nil }
    cart.items.flat_map { |item| expect(item.tags).to be_a(Array) }
    cart.items.select { |item| expect(item).to be_valid }
    cart.items.filter { |item| expect(item).to be_valid }
    cart.items.reject { |item| expect(item).to be_valid }
    cart.items.find { |item| expect(item).to be_valid }
    cart.items.detect { |item| expect(item).to be_valid }
    3.times { expect(cart.add(backpack)).to be_truthy }
    1.upto(2) { |n| expect(n).to be > 0 }
    2.downto(1) { |n| expect(n).to be > 0 }
    1.step(3) { |n| expect(n).to be > 0 }
    loop { expect(cart).to be_valid }
  end

  it 'stops early' do
    expect(cart).to be_valid
    return
    expect(cart).to be_empty
  end

  it 'skips the rest' do
    next
    expect(cart).to be_valid
  end

  it 'fails when the cart is locked' do
    raise 'the cart is locked' if cart.locked?
    fail 'the cart is frozen' unless cart.unlocked?
    expect(cart).to be_valid
  end
end
