import http from 'k6/http';
import { check, sleep } from 'k6';
import { BASE_URL } from '../lib/config.js';

export const options = {
  stages: [
    { duration: '2m', target: 50 },
    { duration: '5m', target: 50 },
    { duration: '2m', target: 150 },
    { duration: '5m', target: 150 },
    { duration: '3m', target: 0 },
  ],
};

const headers = { 'Content-Type': 'application/json' };

export default function () {
  const list = http.get(`${BASE_URL}/orders?page=1`, { headers });
  check(list, {
    'orders list is 200': (r) => r.status === 200,
    'orders list has a page': (r) => r.json('page') === 1,
  });

  const created = http.post(`${BASE_URL}/orders`, JSON.stringify({ sku: 'sauce-labs-backpack', quantity: 1 }), { headers });
  check(created, {
    'order created': (r) => r.status === 201,
  });
  sleep(1);
}
