# frozen_string_literal: true

RSpec.describe Animation do
  it 'finishes animation 1' do
    # qa-core-review-disable-next-line QCR-W001 # expect: QCR-X002
    sleep 1 # expect: QCR-W001
    expect(Animation.done?(1)).to be(true)
  end
end
