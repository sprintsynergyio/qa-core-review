import http from 'k6/http';
import { check, sleep } from 'k6';

export const options = {
  scenarios: {
    a: { executor: 'constant-vus', exec: 'cartOne', vus: 1, duration: '1m' },
    b: { executor: 'constant-vus', exec: 'cartTwo', vus: 1, duration: '1m' },
  },
  thresholds: { http_req_failed: ['rate<0.01'] },
};

export function cartOne() {
  check(http.get('https://api.example.test/cart'), { 'cart is 200': (r) => r.status === 200 });
  sleep(2);
}

export function cartTwo() { // expect: QCR-D001
  check(http.get('https://api.example.test/cart'), { 'cart is 200': (r) => r.status === 200 });
  sleep(2);
}
