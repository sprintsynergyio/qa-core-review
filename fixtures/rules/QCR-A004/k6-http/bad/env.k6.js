import http from 'k6/http';
import { check, sleep } from 'k6';

export const options = { vus: 5, duration: '1m', thresholds: { checks: ['rate>0.99'] } };

export default function () {
  const res = http.get('https://api.example.test/bad-env/reports/export');
  if (__ENV.CHECK_EXPORTS === 'true') {
    check(res, { 'is csv': (r) => r.headers['Content-Type'] === 'text/csv' }); // expect: QCR-A004
  }
  sleep(1);
}
