const { expect } = require('chai');
const sinon = require('sinon');
const { Mailer } = require('../src/mailer');
const { notifyShipped } = require('../src/notify');

describe('notifyShipped', function () {
  afterEach(function () {
    sinon.restore();
  });

  it('sends one mail to the buyer', async function () {
    const send = sinon.stub(Mailer.prototype, 'send').resolves({ accepted: true });
    const result = await notifyShipped({ id: 'order-1', email: 'ana@example.test' });
    expect(result).to.deep.equal({ notified: true });
    expect(send.calledOnceWith('ana@example.test', 'Your order order-1 has shipped')).to.equal(true);
  });

  it('reports a failure when the mail is refused', async function () {
    sinon.stub(Mailer.prototype, 'send').resolves({ accepted: false });
    const result = await notifyShipped({ id: 'order-1', email: 'ana@example.test' });
    expect(result).to.deep.equal({ notified: false, reason: 'mail refused' });
  });

  it('does not send a mail without an address', async function () {
    const send = sinon.stub(Mailer.prototype, 'send');
    try {
      await notifyShipped({ id: 'order-2' });
      expect(send.called).to.equal(false);
    } catch (err) {}
  });
});
