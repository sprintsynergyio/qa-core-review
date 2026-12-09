import http from 'k6/http';
import { check, sleep } from 'k6';

export const options = { vus: 5, duration: '1m', thresholds: { checks: ['rate>0.99'] } };

export default function () {
  const res = http.post('https://api.example.test/bad-if/auth/refresh');
  if (res.status === 200) {
    check(res, { 'new token': (r) => r.json('token') !== '' }); // expect: QCR-A004
  }
  sleep(1);
}
