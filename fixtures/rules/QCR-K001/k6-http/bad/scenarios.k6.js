import http from 'k6/http';
import { check, sleep } from 'k6';

export const options = {
  scenarios: {
    browse: { executor: 'ramping-vus', exec: 'browse', stages: [{ duration: '5m', target: 100 }] },
    buy: { executor: 'constant-arrival-rate', exec: 'buy', rate: 10, timeUnit: '1s', duration: '5m', preAllocatedVUs: 20 },
  },
};

export function browse() { // expect: QCR-K001
  check(http.get('https://api.example.test/bad-scenarios/products'), { 'products are 200': (r) => r.status === 200 });
  sleep(1);
}

export function buy() {
  check(http.post('https://api.example.test/bad-scenarios/orders'), { 'order created': (r) => r.status === 201 });
}
