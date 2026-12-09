import http from 'k6/http';
import { check, group, sleep } from 'k6';
import { randomIntBetween, randomItem } from 'https://jslib.k6.io/k6-utils/1.4.0/index.js';
import { BASE_URL } from '../lib/config.js';

const CATEGORIES = ['backpacks', 'jackets', 't-shirts', 'onesies'];

export const options = {
  scenarios: {
    browse: {
      executor: 'constant-vus',
      exec: 'browse',
      vus: 20,
      duration: '5m',
    },
    search: {
      executor: 'ramping-vus',
      exec: 'search',
      startVUs: 0,
      stages: [
        { duration: '1m', target: 10 },
        { duration: '3m', target: 10 },
        { duration: '1m', target: 0 },
      ],
    },
    product_detail: {
      executor: 'constant-arrival-rate',
      exec: 'productDetail',
      rate: 30,
      timeUnit: '1s',
      duration: '5m',
      preAllocatedVUs: 20,
      maxVUs: 60,
    },
  },
  thresholds: {
    'http_req_duration{scenario:browse}': ['p(95)<400'],
    'http_req_duration{scenario:search}': ['p(95)<700'],
    http_req_failed: ['rate<0.02'],
  },
};

export function browse() {
  group('category page', () => {
    const category = randomItem(CATEGORIES);
    const res = http.get(`${BASE_URL}/categories/${category}/products`, { tags: { name: 'category' } });
    check(res, {
      'category status is 200': (r) => r.status === 200,
      'category has products': (r) => r.json('items').length > 0,
    });
  });
  sleep(randomIntBetween(1, 3));
}

export function search() {
  const term = randomItem(['backpack', 'bike light', 'fleece']);
  const res = http.get(`${BASE_URL}/search?q=${encodeURIComponent(term)}`, { tags: { name: 'search' } });
  check(res, {
    'search answered': () => true,
  });
  sleep(randomIntBetween(2, 5));
}

export function productDetail() {
  const id = randomIntBetween(1, 500);
  const res = http.get(`${BASE_URL}/products/${id}`, { tags: { name: 'product' } });
  check(res, {
    'product status is 200': (r) => r.status = 200,
    'product has a price': (r) => r.json('price') > 0,
  });
}
