# frozen_string_literal: true

require 'shop/order_mailer'

RSpec.describe Shop::OrderMailer do
  subject(:mail) { described_class.confirmation(order) }

  let(:order) { instance_double(Shop::Order, id: 42, email: 'standard_user@example.test', total: 32.39) }

  it 'sends to the customer' do
    expect(mail.to).to eq(['standard_user@example.test'])
  end

  it 'has the order number in the subject' do
    expect(mail.subject).to include('#42')
  end

  it 'shows the total in the body' do
    expect(mail.body.encoded).to match(/\$32\.39/)
  end

  it 'is delivered later' do
    expect { mail.deliver_later }.to change { Shop::OrderMailer.deliveries.size }.by(1)
  end

  context 'when the order has no email' do
    let(:order) { instance_double(Shop::Order, id: 43, email: nil, total: 1.0) }

    it 'raises' do
      expect { mail.to }.to raise_error(Shop::OrderMailer::MissingAddress)
    end
  end

  describe 'attachments' do
    it 'attaches the invoice as a PDF' do
      attachment = mail.attachments.first

      expect(attachment.content_type).to start_with('application/pdf')
      expect(attachment.filename).to eq('invoice-42.pdf')
    end

    it 'names the invoice after the order' do
      attachment = mail.attachments.first

      expect(attachment.filename).to eq('invoice-42.pdf')
      expect(attachment.content_type).to start_with('application/pdf')
    end

    it 'attaches at least the invoice' do
      expect(mail.attachments.size).to be >= 1
    end
  end

  it 'uses the shop name as the sender name' do
    allow(Shop::Settings).to receive(:shop_name).and_return('Swag Labs')

    expect(mail[:from].display_names).to eq(['Swag Labs'])
  end

  it 'logs the delivery' do
    logger = instance_spy(Logger)
    allow(Shop).to receive(:logger).and_return(logger)

    mail.deliver_now

    expect(logger).to have_received(:info).with(/confirmation sent to standard_user/)
  end
end
