# frozen_string_literal: true

RSpec.describe Animation do
  it 'finishes animation 3' do
    # qa-core-review-disable-next-line QCR-W001 # expect: QCR-X002
    sleep 3 # expect: QCR-W001
    expect(Animation.done?(3)).to be(true)
  end
end
