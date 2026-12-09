import http from 'k6/http';
import { check, sleep } from 'k6';

// qa-core-review-disable-next-line QCR-A001, QCR-K001 // expect: QCR-X002
export default function () { // expect: QCR-K001
  check(http.get('https://api.example.test/bad-two-rules/orders'), { 'orders are 200': (r) => r.status === 200 });
  sleep(2);
}
