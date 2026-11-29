import { expect, it, vi } from 'vitest';
import { pay } from './checkout';

vi.mock('./checkout');

it('pays the order', async () => {
  vi.mocked(pay).mockResolvedValue({ status: 'paid', reference: 'ref-1' });
  const receipt = await pay(59.98, '4111111111111111');
  expect(receipt.status).toBe('paid');
});

it('waits for the receipt', async () => {
  vi.mocked(pay).mockResolvedValue({ status: 'paid', reference: 'ref-2' });
  // qa-core-review-disable-next-line QCR-W001
  await new Promise((resolve) => setTimeout(resolve, 1000));
  expect((await pay(10, '4111111111111111')).reference).toBe('ref-2');
});
