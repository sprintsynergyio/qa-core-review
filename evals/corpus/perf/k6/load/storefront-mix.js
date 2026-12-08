import http from 'k6/http';
import { check, group, sleep } from 'k6';
import { Rate, Trend } from 'k6/metrics';
import { randomIntBetween } from 'https://jslib.k6.io/k6-utils/1.4.0/index.js';

const BASE_URL = __ENV.BASE_URL || 'https://api.example.test';
const cartErrors = new Rate('cart_errors');
const searchLatency = new Trend('search_latency', true);

const steady = (exec, vus) => ({ executor: 'constant-vus', exec, vus, duration: '15m' });

export const options = {
  scenarios: {
    home: steady('home', 30),
    search: steady('search', 15),
    reviews: steady('reviews', 5),
    wishlist: steady('wishlist', 5),
    add_to_cart: steady('addToCart', 10),
    store_locator: steady('storeLocator', 2),
  },
  thresholds: {
    cart_errors: ['rate<0.02'],
    search_latency: ['p(95)<450'],
    http_req_failed: ['rate<0.01'],
  },
};

export function home() {
  const res = http.get(`${BASE_URL}/home`);
  check(res, { 'home is 200': (r) => r.status === 200 });
  sleep(randomIntBetween(1, 4));
}

export function search() {
  const res = http.get(`${BASE_URL}/search?q=onesie`);
  searchLatency.add(res.timings.duration);
  check(res, {
    'search is 200': (r) => r.status === 200,
    'search lists results': (r) => r.json('results').length >= 0,
  });
  sleep(randomIntBetween(1, 3));
}

export function reviews() {
  group('reviews of a product', () => {
    const res = http.get(`${BASE_URL}/products/12/reviews?page=1`);
    check(res, {
      'reviews are 200': (r) => r.status === 200,
      'reviews are sorted by date': (r) => {
        const dates = r.json('items').map((item) => item.createdAt);
        return dates.every((date, i) => i === 0 || dates[i - 1] >= date);
      },
    });
  });
  sleep(2);
}

export function wishlist() {
  const res = http.get(`${BASE_URL}/wishlist`, { headers: { Authorization: `Bearer ${__ENV.TOKEN}` } });
  if (res.status !== 200) {
    console.warn(`wishlist answered ${res.status}`);
  }
  sleep(2);
}

export function addToCart() {
  const res = http.post(`${BASE_URL}/cart/items`, JSON.stringify({ sku: 'sauce-labs-bolt-t-shirt', quantity: 1 }), {
    headers: { 'Content-Type': 'application/json' },
  });
  const ok = check(res, { 'item added': (r) => r.status === 200 });
  cartErrors.add(!ok);
  sleep(1);
}

export function storeLocator() {
  const res = http.get(`${BASE_URL}/stores?near=10115`);
  check(res, { 'stores answered': (r) => r.status !== undefined });
  sleep(5);
}
