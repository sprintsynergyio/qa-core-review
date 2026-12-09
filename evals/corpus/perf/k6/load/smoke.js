import http from 'k6/http';
import { check, sleep } from 'k6';
import { BASE_URL } from '../lib/config.js';

export const options = {
  vus: 1,
  duration: '30s',
  thresholds: {
    http_req_failed: ['rate<0.01'],
    http_req_duration: ['p(95)<800'],
    checks: ['rate==1.0'],
  },
};

export default function () {
  const health = http.get(`${BASE_URL}/health`);
  check(health, {
    'health status is 200': (r) => r.status === 200,
    'health reports ok': (r) => r.json('status') === 'ok',
  });

  const products = http.get(`${BASE_URL}/products?limit=5`);
  check(products, {
    'products status is 200': (r) => r.status === 200,
    'five products come back': (r) => r.json('items').length === 5,
  });
  sleep(1);
}
