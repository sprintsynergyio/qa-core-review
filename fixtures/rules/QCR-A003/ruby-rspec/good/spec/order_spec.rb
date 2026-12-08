# frozen_string_literal: true

RSpec.describe Order do
  subject { Order.new(total: 0) }

  it { is_expected.to be_empty }
end
