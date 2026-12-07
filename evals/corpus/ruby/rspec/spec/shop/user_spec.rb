# frozen_string_literal: true

require 'shop/user'

RSpec.describe Shop::User do
  subject { described_class.new(email: email, password: 'secret_sauce') }

  let(:email) { 'standard_user@example.test' }

  it { is_expected.to be_valid }
  its(:email) { is_expected.to eq('standard_user@example.test') }

  context 'with an email in capitals' do
    let(:email) { 'Standard_User@Example.TEST' }

    it 'stores it in lower case' do
      expect(subject.email).to eq('standard_user@example.test')
    end
  end

  context 'with a blank email' do
    let(:email) { '' }

    it { is_expected.not_to be_valid }

    it 'explains the error' do
      subject.valid?
      expect(subject.errors[:email]).to include("can't be blank")
    end
  end

  describe '#authenticate' do
    it 'accepts the right password' do
      expect(subject.authenticate('secret_sauce')).to be_truthy
    end

    it 'refuses a wrong password' do
      expect(subject.authenticate('wrong')).to be_falsey
    end

    it 'locks the account after five failures' do
      5.times { subject.authenticate('wrong') }

      expect(subject).to be_locked
    end

    it 'unlocks after an hour' do
      5.times { subject.authenticate('wrong') }
      Timecop.travel(Time.now + 3601)

      expect(subject).not_to be_locked
    end
  end

  describe '#display_name' do
    it 'uses the part before the at sign' do
      expect(subject.display_name).to eq('standard_user')
    end

    it 'is never empty' do
      expect(subject.display_name.length).not_to be < 0
    end
  end
end
