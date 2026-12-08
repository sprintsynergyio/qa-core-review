import http from 'k6/http';
import { check, sleep } from 'k6';

const BASE_URL = 'https://api.example.test';

export const options = {
  scenarios: {
    poll_stock: { executor: 'constant-vus', exec: 'pollStock', vus: 3, duration: '10m' },
    push_updates: { executor: 'per-vu-iterations', exec: 'pushUpdates', vus: 2, iterations: 50 },
  },
};

export function pollStock() {
  const res = http.get(`${BASE_URL}/inventory?warehouse=berlin`);
  const items = res.json('items') || [];
  items.forEach((item) => {
    check(item, { 'stock is never negative': (i) => i.quantity >= 0 });
  });
  sleep(5);
}

export function pushUpdates() {
  const update = { sku: 'sauce-labs-fleece-jacket', delta: -1 };
  const res = http.patch(`${BASE_URL}/inventory`, JSON.stringify(update), { headers: { 'Content-Type': 'application/json' } });
  check(res, { 'update accepted': (r) => r.status === 202 });
  const job = res.json('jobId');
  let status = 'queued';
  for (let attempt = 0; attempt < 10 && status !== 'done'; attempt += 1) {
    sleep(1);
    status = http.get(`${BASE_URL}/jobs/${job}`).json('status');
  }
  check(status, { 'job finished': (s) => s === 'done' });
}
