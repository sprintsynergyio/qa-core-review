import http from 'k6/http';
import { sleep } from 'k6';
import { expectJson, expectStatus } from '../lib/checks.js';
import { BASE_URL } from '../lib/config.js';

export const options = {
  scenarios: {
    list_products: { executor: 'constant-vus', exec: 'listProducts', vus: 10, duration: '2m' },
    list_reviews: { executor: 'constant-vus', exec: 'listReviews', vus: 5, duration: '2m' },
    list_categories: { executor: 'constant-vus', exec: 'listCategories', vus: 5, duration: '2m' },
    list_brands: { executor: 'constant-vus', exec: 'listBrands', vus: 2, duration: '2m' },
  },
  thresholds: {
    'http_req_duration{scenario:list_products}': ['p(95)<300'],
    checks: ['rate>0.95'],
  },
};

export function listProducts() {
  const res = http.get(`${BASE_URL}/products`);
  expectStatus(res, 200, 'products');
  expectJson(res, 'products');
  sleep(1);
}

export function listReviews() {
  const res = http.get(`${BASE_URL}/products/7/reviews`);
  expectStatus(res, 200, 'reviews');
  sleep(1);
}

export function listCategories() {
  const res = http.get(`${BASE_URL}/categories`);
  expectStatus(res, 200, 'categories');
  expectJson(res, 'categories');
  sleep(1);
}

export function listBrands() {
  http.get(`${BASE_URL}/brands`);
  sleep(1);
}
