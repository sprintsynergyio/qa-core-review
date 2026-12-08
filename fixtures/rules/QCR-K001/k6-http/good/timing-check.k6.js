import http from 'k6/http';
import { check, sleep } from 'k6';

export const options = { vus: 10, duration: '5m' };

export default function () {
  const res = http.get('https://api.example.test/good-timing-check/products');
  check(res, {
    'products are 200': (r) => r.status === 200,
    'products are fast': (r) => r.timings.duration < 400,
  });
  sleep(1);
}
