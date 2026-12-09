import http from 'k6/http';
import { check, sleep } from 'k6';

export const options = {
  scenarios: {
    a: { executor: 'constant-vus', exec: 'browseA', vus: 5, duration: '1m' },
    b: { executor: 'constant-vus', exec: 'browseB', vus: 5, duration: '1m' },
  },
  thresholds: { http_req_failed: ['rate<0.01'] },
};

export function browseA() {
  const res = http.get('https://api.example.test/products');
  check(res, { 'products are 200': (r) => r.status === 200 });
  sleep(2);
}

export function browseB() { // expect: QCR-D001
  const res = http.get('https://api.example.test/products');
  check(res, { 'products are 200': (r) => r.status === 200 });
  sleep(2);
}
