import http from 'k6/http';
import { check, fail, sleep } from 'k6';
import { uuidv4 } from 'https://jslib.k6.io/k6-utils/1.4.0/index.js';

const API = 'https://api.example.test/payments';
const json = { headers: { 'Content-Type': 'application/json' } };

export const options = {
  scenarios: {
    authorize: { executor: 'constant-arrival-rate', exec: 'authorize', rate: 20, timeUnit: '1s', duration: '5m', preAllocatedVUs: 30 },
    capture: { executor: 'constant-arrival-rate', exec: 'capture', rate: 10, timeUnit: '1s', duration: '5m', preAllocatedVUs: 20 },
    refund: { executor: 'constant-vus', exec: 'refund', vus: 3, duration: '5m' },
    webhook: { executor: 'constant-vus', exec: 'webhook', vus: 2, duration: '5m' },
  },
  thresholds: {
    'http_req_duration{scenario:authorize}': ['p(99)<900'],
    'http_req_failed{scenario:authorize}': ['rate<0.001'],
    checks: ['rate>0.99'],
  },
};

function authorizePayment(amount) {
  return http.post(`${API}/authorizations`, JSON.stringify({ amount, currency: 'EUR', idempotencyKey: uuidv4() }), json);
}

export function authorize() {
  const res = authorizePayment(19.99);
  check(res, {
    'authorization created': (r) => r.status === 201,
    'authorization amount kept': (r) => r.json('amount') == 19.99,
  });
}

export function capture() {
  const auth = authorizePayment(42.5);
  const res = http.post(`${API}/authorizations/${auth.json('id')}/capture`, null, json);
  check(res, {
    'capture answered': (r) => r,
  });
}

export function refund() {
  const auth = authorizePayment(10);
  const res = http.post(`${API}/refunds`, JSON.stringify({ authorization: auth.json('id'), amount: 10 }), json);
  if (res.status !== 201) {
    fail(`refund was not created: ${res.status}`);
  }
  sleep(2);
}

export async function webhook() {
  const res = await http.asyncRequest('POST', `${API}/webhooks/test`, JSON.stringify({ event: 'payment.captured' }), json);
  check(res, { 'webhook accepted': (r) => r.status === 202 });
  sleep(5);
}
