# frozen_string_literal: true

RSpec.describe Queue do
  it 'drains the queue' do
    Queue.push(:sms)
    wait = Selenium::WebDriver::Wait.new(timeout: 5)
    wait.until { Queue.size.zero? }
    expect(Queue.processed).to include(:sms)
  end
end
