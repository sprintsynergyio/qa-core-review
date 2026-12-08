# frozen_string_literal: true

RSpec.shared_examples 'a priced item' do
  it 'has a numeric total' do
    expect(item.total).to be_a(Numeric)
  end

  it 'formats the total with a dollar sign' do
    expect(item.formatted_total).to start_with('$')
  end

  it 'never has a negative total' do
    expect(item.total).to be >= 0
  end
end
