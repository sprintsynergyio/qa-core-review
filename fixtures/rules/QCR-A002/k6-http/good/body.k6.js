import http from 'k6/http';
import { check, sleep } from 'k6';

export const options = {
  vus: 5,
  duration: '1m',
  thresholds: { http_req_failed: ['rate<0.01'], http_req_duration: ['p(95)<500'] },
};

export default function () {
  const res = http.get('https://api.example.test/good-body/products/7');
  check(res, {
    'price is set': (r) => r.json('price') > 0,
    'name is right': (r) => r.json('name') === 'Sauce Labs Backpack',
  });
  sleep(1);
}
