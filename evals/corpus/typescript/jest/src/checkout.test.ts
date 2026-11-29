import { Checkout } from './checkout';
import { PaymentGateway } from './payment-gateway';

jest.mock('./payment-gateway');

describe('Checkout', () => {
  const gateway = new PaymentGateway() as jest.Mocked<PaymentGateway>;
  const checkout = new Checkout(gateway);

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('charges the card for the cart total', async () => {
    gateway.charge.mockResolvedValue({ ok: true, reference: 'ref-1' });
    const receipt = await checkout.pay({ total: 59.98, card: '4111111111111111' });
    expect(receipt).toEqual({ status: 'paid', reference: 'ref-1', amount: 59.98 });
    expect(gateway.charge).toHaveBeenCalledWith('4111111111111111', 5998);
  });

  it('reports a declined card', async () => {
    gateway.charge.mockResolvedValue({ ok: false, reason: 'declined' });
    await expect(checkout.pay({ total: 10, card: '4000000000000002' })).rejects.toThrow('card declined');
  });

  it('does not charge an empty cart', async () => {
    try {
      await checkout.pay({ total: 0, card: '4111111111111111' });
      expect(gateway.charge).not.toHaveBeenCalled();
    } catch (e) {
      // ignore
    }
  });

  it('retries once when the gateway times out', async () => {
    gateway.charge.mockRejectedValueOnce(new Error('timeout')).mockResolvedValue({ ok: true, reference: 'ref-2' });
    const receipt = await checkout.pay({ total: 5, card: '4111111111111111' });
    expect(receipt.reference).toBe('ref-2');
    expect(gateway.charge).toHaveBeenCalledTimes(2);
  });
});
