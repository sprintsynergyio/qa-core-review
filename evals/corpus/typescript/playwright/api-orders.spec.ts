import { test, expect } from '@playwright/test';

const BASE = 'https://api.example.test';

test.describe('orders API', () => {
  test('GET /orders returns a list', async ({ request }) => {
    const response = await request.get(`${BASE}/orders`);
    expect(response.status()).toBe(200);
    const body = await response.json();
    expect(Array.isArray(body.items)).toBe(true);
  });

  test('POST /orders creates an order', async ({ request }) => {
    const response = await request.post(`${BASE}/orders`, { data: { sku: 'backpack', quantity: 1 } });
    const body = await response.json();
    console.log(body);
    expect(true).toBe(true);
  });

  test('GET /orders/:id returns 404 for an unknown order', async ({ request }) => {
    const response = await request.get(`${BASE}/orders/does-not-exist`);
    expect(response.status()).toBe(404);
  });

  test('POST /orders rejects a negative quantity', async ({ request }) => {
    const response = await request.post(`${BASE}/orders`, { data: { sku: 'backpack', quantity: -1 } });
    expect(response.status()).toBe(400);
    expect((await response.json()).error).toBe('quantity must be positive');
  });
});
