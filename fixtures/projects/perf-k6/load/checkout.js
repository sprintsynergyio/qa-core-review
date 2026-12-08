import http from 'k6/http';
import { sleep } from 'k6';
import { expectCreated } from './lib/checks.js';

export const options = {
  vus: 20,
  duration: '5m',
};

export default function () {
  const res = http.post('https://api.example.test/orders', JSON.stringify({ sku: 'sauce-labs-backpack' }));
  expectCreated(res);
  sleep(1);
}

export function handleSummary(data) {
  return { 'summary.json': JSON.stringify(data) };
}
