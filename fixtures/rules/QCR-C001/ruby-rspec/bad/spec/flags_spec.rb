# frozen_string_literal: true

RSpec.describe Flags do
  it 'reads the flags file' do
    file = Tempfile.new('flags') # expect: QCR-C001
    file.write("new_checkout: true\n")
    file.flush
    expect(Flags.load(file.path)).to include('new_checkout' => true)
  end
end
