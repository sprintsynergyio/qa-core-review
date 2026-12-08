# frozen_string_literal: true

RSpec.describe ReportJob do
  it 'writes the report' do
    ReportJob.perform_later
    sleep 2 # expect: QCR-W001
    expect(Report.count).to eq(1)
  end
end
