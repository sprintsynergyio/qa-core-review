import http from 'k6/http';
import { check, sleep } from 'k6';

export const options = { vus: 50, duration: '10m' };

export default function () { // expect: QCR-K001
  check(http.get('https://api.example.test/bad-vus-only/products'), { 'products are 200': (r) => r.status === 200 });
  sleep(5);
}
