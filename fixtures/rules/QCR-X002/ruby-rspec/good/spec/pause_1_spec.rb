# frozen_string_literal: true

RSpec.describe Animation do
  it 'finishes animation 4' do
    # qa-core-review-disable-next-line QCR-W001 -- the animation has no event to wait for
    sleep 1
    expect(Animation.done?(4)).to be(true)
  end
end
