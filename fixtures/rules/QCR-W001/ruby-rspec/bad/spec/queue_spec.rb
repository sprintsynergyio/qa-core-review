# frozen_string_literal: true

RSpec.describe Queue do
  it 'drains the queue' do
    Queue.push(:email)
    sleep(0.5) # expect: QCR-W001
    expect(Queue.size).to eq(0)
  end
end
