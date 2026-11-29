import { expect, it, vi } from 'vitest';
import { total } from '../src/cart';

const password = 'hunter2-not-real';
const apiKey = `key-part-one
key-part-two`;
const headers = { Authorization: 'Bearer __OPAQUE__', 'x-session': "abc123" };
const awsKey = '__AWS__';
const label = 'Total price';

it('adds the prices', () => {
  expect(total([1, 2])).toBe(3);
});

it('logs in with the saved user', async () => {
  const login = vi.fn();
  login({ user: 'ana', secret: 'open-sesame', mail: 'ana@example.test' });
  await new Promise((resolve) => setTimeout(resolve, 3000));
});
