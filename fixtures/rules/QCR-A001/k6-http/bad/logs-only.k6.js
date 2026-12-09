import http from 'k6/http';
import { check, sleep } from 'k6';

export const options = { vus: 5, duration: '1m', thresholds: { 'http_req_duration{scenario:other}': ['p(95)<500'] } };

export default function () { // expect: QCR-A001, QCR-K001
  const res = http.get('https://api.example.test/bad-logs-only/orders');
  console.log(`orders answered ${res.status}`);
  sleep(1);
}
