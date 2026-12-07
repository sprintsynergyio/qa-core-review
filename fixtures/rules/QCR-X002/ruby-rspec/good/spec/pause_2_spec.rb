# frozen_string_literal: true

RSpec.describe Animation do
  it 'finishes animation 5' do
    # qa-core-review-disable-next-line QCR-W001 -- the animation has no event to wait for
    sleep 2
    expect(Animation.done?(5)).to be(true)
  end
end
