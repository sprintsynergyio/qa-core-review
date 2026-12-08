// qa-core-review-disable QCR-K001 -- this smoke script only warms the cache before the load run
import http from 'k6/http';
import { check, sleep } from 'k6';

export default function () {
  check(http.get('https://api.example.test/good-file-reason/cart'), { 'cart is 200': (r) => r.status === 200 });
}
