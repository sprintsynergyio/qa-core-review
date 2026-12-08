# frozen_string_literal: true

RSpec.describe Flags do
  it 'reads the flags file' do
    Tempfile.create('flags') do |file|
      file.write("new_checkout: false\n")
      file.flush
      expect(Flags.load(file.path)).to include('new_checkout' => false)
    end
  end
end
