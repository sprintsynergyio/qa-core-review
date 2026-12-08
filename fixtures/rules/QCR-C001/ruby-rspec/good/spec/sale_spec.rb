# frozen_string_literal: true

RSpec.describe Sale do
  before { Timecop.freeze(Time.utc(2026, 12, 1)) }
  after { Timecop.return }

  it 'is off in December' do
    expect(Sale.active?).to be(false)
  end
end
