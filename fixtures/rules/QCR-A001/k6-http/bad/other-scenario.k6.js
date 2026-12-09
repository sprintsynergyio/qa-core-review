import http from 'k6/http';
import { check, sleep } from 'k6';

export const options = {
  scenarios: {
    browse: { executor: 'constant-vus', exec: 'browse', vus: 5, duration: '1m' },
    cart: { executor: 'constant-vus', exec: 'cart', vus: 2, duration: '1m' },
  },
  thresholds: { 'http_req_duration{scenario:browse}': ['p(95)<400'] },
};

export function browse() {
  http.get('https://api.example.test/bad-other-scenario/products');
  sleep(1);
}

export function cart() { // expect: QCR-A001
  http.get('https://api.example.test/bad-other-scenario/cart');
  sleep(1);
}
