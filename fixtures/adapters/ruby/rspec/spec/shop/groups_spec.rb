# frozen_string_literal: true

require 'shop/order'

RSpec.shared_examples 'a priced item' do
  it 'has a price' do
    expect(item.price).to be_a(Numeric)
  end
end

RSpec.shared_examples_for 'a named item' do
  it 'has a name' do
    expect(item.name).not_to be_nil
  end
end

RSpec.shared_context 'with a logged in user' do
  let(:user) { Shop::User.new(email: 'standard_user@example.test') }
end

module Shop
  RSpec.describe Order do
    include_context 'with a logged in user'

    context 'when placed' do
      it 'is placed', :focus do
        expect(Order.new.place!).to be_placed
      end

      fit 'is paid' do
        expect(Order.new.pay!).to be_paid
      end

      fspecify 'is shipped' do
        expect(Order.new.ship!).to be_shipped
      end

      fexample 'is delivered' do
        expect(Order.new.deliver!).to be_delivered
      end

      focus 'is closed' do
        expect(Order.new.close!).to be_closed
      end

      it 'is refunded', focus: true, skip: 'refunds wait for the sandbox' do
        expect(Order.new.refund!).to be_refunded
      end
    end

    context 'when skipped' do
      xit 'is cancelled' do
        expect(Order.new.cancel!).to be_cancelled
      end

      xspecify 'is archived' do
        expect(Order.new.archive!).to be_archived
      end

      xexample 'is restored' do
        expect(Order.new.restore!).to be_restored
      end

      skip 'is split' do
        expect(Order.new.split!).to be_split
      end

      it 'is merged', :skip do
        expect(Order.new.merge!).to be_merged
      end

      it 'is reopened', skip: ENV['CI'] do
        expect(Order.new.reopen!).to be_open
      end

      it 'is copied', if: RUBY_VERSION >= '3.2' do
        expect(Order.new.copy!).to be_copied
      end

      it 'is printed', unless: ENV['HEADLESS'] do
        expect(Order.new.print!).to be_printed
      end

      it 'is exported' do
        skip 'the exporter is not ready'
        expect(Order.new.export!).to be_exported
      end

      it 'is imported' do
        skip 'only on CI' unless ENV['CI']
        expect(Order.new.import!).to be_imported
      end

      it 'is not built yet'
    end

    context 'when expected to fail' do
      pending 'rounds the tax up' do
        expect(Order.new.tax).to eq(2.6)
      end

      it 'rounds the shipping up', pending: 'bug in rounding' do
        expect(Order.new.shipping).to eq(5.0)
      end

      it 'rounds the total up' do
        pending('bug in rounding')
        expect(Order.new.total).to eq(33.0)
      end
    end

    fdescribe 'focused group' do
      it('runs alone') { expect(Order.new).to be_valid }
    end

    fcontext 'focused context' do
      it('runs alone too') { expect(Order.new).to be_valid }
    end

    xdescribe 'skipped group' do
      it('is skipped') { expect(Order.new).to be_valid }
    end

    xcontext 'skipped context' do
      it('is skipped too') { expect(Order.new).to be_valid }
    end

    example_group 'an example group' do
      it_behaves_like 'a priced item' do
        let(:item) { Order.new }
      end
    end

    %w[standard express].each do |method|
      it "ships by #{method}" do
        expect(Order.new(shipping: method).shipping_cost).to be > 0
      end
    end

    { 'SAVE10' => 90 }.each do |code, total|
      it "applies #{code}" do
        expect(Order.new(total: 100).apply(code).total).to eq(total)
      end
    end
  end
end

RSpec.describe 'Suite hooks' do
  subject!(:shop) { Shop.boot }

  before(:suite) { Shop.boot }
  after(:suite) { Shop.shutdown }
  after(:context) { Shop.reset }

  it 'boots' do
    expect(Shop).to be_booted
  end
end
