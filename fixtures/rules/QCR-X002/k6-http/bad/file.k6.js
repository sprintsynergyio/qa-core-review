// qa-core-review-disable QCR-K001 // expect: QCR-X002
import http from 'k6/http';
import { check, sleep } from 'k6';

export default function () { // expect: QCR-K001
  check(http.get('https://api.example.test/bad-file/cart'), { 'cart is 200': (r) => r.status === 200 });
}
