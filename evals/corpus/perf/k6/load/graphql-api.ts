import http from 'k6/http';
import { check, sleep } from 'k6';
import { Options } from 'k6/options';

const ENDPOINT = 'https://api.example.test/graphql';

export const options: Options = {
  scenarios: {
    catalog_query: { executor: 'constant-vus', exec: 'catalogQuery', vus: 15, duration: '3m' },
    order_mutation: { executor: 'constant-arrival-rate', exec: 'orderMutation', rate: 5, timeUnit: '1s', duration: '3m', preAllocatedVUs: 10 },
  },
};

const headers = { 'Content-Type': 'application/json' };

export function catalogQuery(): void {
  const query = 'query { products(first: 10) { id name price } }';
  const res = http.post(ENDPOINT, JSON.stringify({ query }), { headers });
  check(res, {
    'catalog query is 200': (r) => r.status === 200,
    'catalog query has no errors': (r) => !r.json('errors'),
    'catalog query is fast': (r) => r.timings.duration < 400,
  });
  sleep(1);
}

export function orderMutation(): void {
  const mutation = 'mutation { placeOrder(sku: "sauce-labs-onesie", quantity: 1) { id status } }';
  const res = http.post(ENDPOINT, JSON.stringify({ query: mutation }), { headers });
  check(res, {
    'order mutation is 200': (r) => r.status === 200,
    'order is placed': (r) => r.json('data.placeOrder.status') === 'PLACED',
    'order mutation is fast': (r) => r.timings.waiting < 600,
  });
}
