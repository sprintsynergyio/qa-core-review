import { Checkout } from './checkout';
import { PaymentGateway } from './payment-gateway';

jest.mock('./payment-gateway');

it('returns the receipt of a paid order', async () => {
  const gateway = new PaymentGateway();
  jest.mocked(gateway.charge).mockResolvedValue({ ok: true, reference: 'ref-1' });
  const receipt = await new Checkout(gateway).pay(59.98);
  expect(receipt.reference).toBe('ref-1');
});

it('reads the charge back from the mock', async () => {
  const gateway = new PaymentGateway();
  (gateway.charge as jest.Mock).mockResolvedValue({ ok: true, reference: 'ref-2' });
  let charge = await gateway.charge(100);
  expect(charge.reference).toBe('ref-2');
  charge = await gateway.charge(200);
  expect(charge.ok).toBe(true);
});
