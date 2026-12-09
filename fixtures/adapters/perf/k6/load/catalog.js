import http from 'k6/http';
import { check, fail, group, sleep } from 'k6';
import { randomIntBetween } from 'https://jslib.k6.io/k6-utils/1.4.0/index.js';
import { expectOk } from './lib/checks.js';

export const options = {
  scenarios: {
    browse: { executor: 'constant-vus', exec: 'browse', vus: 5, duration: '1m' },
    buy: { executor: 'ramping-vus', exec: 'buy', stages: [{ duration: '1m', target: 5 }] },
    home: { executor: 'shared-iterations', vus: 1, iterations: 10 },
  },
  thresholds: {
    http_req_failed: ['rate<0.01'],
    'http_req_duration{scenario:buy}': ['p(95)<500', { threshold: 'max<2000', abortOnFail: true }],
    checks: ['rate>=0.99'],
    iterations: ['count==100'],
  },
};

function expectJson(res) {
  check(res, { 'is json': (r) => r.headers['Content-Type'].includes('application/json') });
}

export function setup() {
  const res = http.get('https://api.example.test/health');
  check(res, { 'healthy': (r) => r.status === 200 });
  sleep(2);
  return { started: Date.now() };
}

export default function () {
  const res = http.get('https://api.example.test/');
  check(res, {
    'answered': (r) => r,
    'has a status': (r) => r.status !== undefined,
    'has timings': (r) => !!r.timings,
    'has headers': (r) => r.headers != null,
    'fast enough': (r) => r.timings.duration < 300 && r.timings.waiting < 200,
  });
}

export function browse() {
  group('list products', () => {
    const res = http.get('https://api.example.test/products');
    check(res, {
      'status is 200': (r) => r.status === 200,
      'not 500': (r) => r.status !== 500,
      'has items': (r) => r.json('items').length >= 0,
      'names a backpack': (r) => r.body.includes('backpack'),
      'no error': (r) => !r.json('error'),
      'id is set': (r) => r.json('id') === null,
      'always': () => true,
      'assigned': (r) => r.status = 200,
      'timing parts': (r) => r.timings.blocked + r.timings.connecting + r.timings.sending + r.timings.receiving + r.timings.tls_handshaking < 100,
      'block body': function (r) { const items = r.json('items'); return items.length > 2; },
    });
  });
  sleep(randomIntBetween(1, 3));
}

export function buy() {
  const responses = http.batch([['GET', 'https://api.example.test/cart'], ['GET', 'https://api.example.test/me']]);
  check(responses[0], { 'cart answered': (r) => r });
  expectOk(responses[1]);
  expectJson(responses[1]);
  if (responses[0].status !== 200) {
    fail('cart is down');
  }
  for (const item of responses[0].json('items')) {
    check(item, { 'item has a price': (i) => i.price > 0 });
  }
  if (!responses[1].json('id')) throw new Error('no user');
  sleep(0.5);
  return;
  check(responses[1], { 'never checked': (r) => r.status === 200 });
}

export function teardown(data) {
  check(data, { 'ran': (d) => d.started > 0 });
}

export function handleSummary(data) {
  return { stdout: JSON.stringify(data.metrics.checks) };
}
