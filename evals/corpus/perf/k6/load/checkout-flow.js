import http from 'k6/http';
import { check, group, sleep } from 'k6';
import { randomIntBetween } from 'https://jslib.k6.io/k6-utils/1.4.0/index.js';
import { BASE_URL } from '../lib/config.js';
import { authHeaders, login } from '../lib/auth.js';

export const options = {
  stages: [
    { duration: '2m', target: 25 },
    { duration: '6m', target: 25 },
    { duration: '2m', target: 0 },
  ],
  thresholds: {
    checks: ['rate>0.99'],
    'http_req_duration{group:::checkout}': ['p(95)<1200'],
    http_req_failed: [{ threshold: 'rate<0.01', abortOnFail: true, delayAbortEval: '30s' }],
  },
};

export function setup() {
  const token = login('load_user', __ENV.LOAD_USER_PASSWORD);
  const res = http.get(`${BASE_URL}/products?limit=20`, authHeaders(token));
  check(res, { 'catalog for setup is 200': (r) => r.status === 200 });
  return { token, productIds: res.json('items').map((item) => item.id) };
}

export default function (data) {
  const params = authHeaders(data.token);
  let cartId;

  group('cart', () => {
    const created = http.post(`${BASE_URL}/carts`, null, params);
    check(created, { 'cart created': (r) => r.status === 201 });
    cartId = created.json('id');

    const responses = http.batch([
      ['POST', `${BASE_URL}/carts/${cartId}/items`, JSON.stringify({ productId: data.productIds[0], quantity: 1 }), params],
      ['POST', `${BASE_URL}/carts/${cartId}/items`, JSON.stringify({ productId: data.productIds[1], quantity: 2 }), params],
    ]);
    check(responses[0], { 'first item added': (r) => r.status === 200 });
    check(responses[1], { 'second item added': (r) => r.status === 200 });
  });

  sleep(randomIntBetween(1, 2));

  group('checkout', () => {
    const order = http.post(`${BASE_URL}/carts/${cartId}/checkout`, JSON.stringify({ payment: 'test-card' }), params);
    check(order, {
      'order accepted': (r) => r.status === 201,
      'order has a number': (r) => /^ORD-\d+$/.test(r.json('orderNumber')),
    });
  });

  sleep(randomIntBetween(2, 4));
}

export function teardown(data) {
  const res = http.del(`${BASE_URL}/test-data/orders?createdBy=load_user`, null, authHeaders(data.token));
  check(res, { 'test orders removed': (r) => r.status === 204 });
}
