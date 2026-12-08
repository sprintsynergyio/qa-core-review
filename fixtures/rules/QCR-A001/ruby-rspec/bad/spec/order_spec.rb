# frozen_string_literal: true

RSpec.describe Order do
  def place(order)
    order.place!
    order.reload
  end

  it 'places the order' do # expect: QCR-A001
    place(Order.new(total: 15.98))
  end
end
