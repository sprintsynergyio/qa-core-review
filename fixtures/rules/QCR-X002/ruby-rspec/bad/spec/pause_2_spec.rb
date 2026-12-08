# frozen_string_literal: true

RSpec.describe Animation do
  it 'finishes animation 2' do
    # qa-core-review-disable-next-line QCR-W001 # expect: QCR-X002
    sleep 2 # expect: QCR-W001
    expect(Animation.done?(2)).to be(true)
  end
end
