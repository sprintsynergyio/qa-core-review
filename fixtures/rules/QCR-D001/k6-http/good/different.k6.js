import http from 'k6/http';
import { check, sleep } from 'k6';

export const options = {
  scenarios: {
    a: { executor: 'constant-vus', exec: 'products', vus: 5, duration: '1m' },
    b: { executor: 'constant-vus', exec: 'categories', vus: 5, duration: '1m' },
  },
  thresholds: { http_req_failed: ['rate<0.01'] },
};

export function products() {
  check(http.get('https://api.example.test/good-different/products'), { 'products are 200': (r) => r.status === 200 });
  sleep(1);
}

export function categories() {
  check(http.get('https://api.example.test/good-different/categories'), { 'categories are 200': (r) => r.status === 200 });
  sleep(1);
}
