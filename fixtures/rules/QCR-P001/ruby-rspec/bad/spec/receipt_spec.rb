# frozen_string_literal: true

RSpec.describe Receipt do
  it 'renders the receipt' do
    html = Receipt.new(total: 32.39).render
    expect(html).to match_snapshot('receipt') # expect: QCR-P001
  end
end
