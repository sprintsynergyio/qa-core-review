# frozen_string_literal: true

RSpec.describe Receipt do
  it 'renders the receipt' do
    html = Receipt.new(total: 9.99).render
    expect(html).to include('$9.99')
  end
end
