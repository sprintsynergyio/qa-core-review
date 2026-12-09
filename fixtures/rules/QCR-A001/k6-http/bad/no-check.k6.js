import http from 'k6/http';
import { check, sleep } from 'k6';

export const options = { vus: 5, duration: '1m', thresholds: { checks: ['rate>0.99'] } };

export default function () { // expect: QCR-A001, QCR-K001
  http.get('https://api.example.test/bad-no-check/products');
  sleep(1);
}
