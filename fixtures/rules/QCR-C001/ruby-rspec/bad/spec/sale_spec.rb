# frozen_string_literal: true

RSpec.describe Sale do
  it 'is on in November' do
    Timecop.freeze(Time.utc(2026, 11, 27)) # expect: QCR-C001
    expect(Sale.active?).to be(true)
  end
end
