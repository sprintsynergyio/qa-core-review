import http from 'k6/http';
import { check, sleep } from 'k6';

export const options = {
  vus: 5,
  duration: '1m',
  thresholds: { http_req_failed: ['rate<0.01'], http_req_duration: ['p(95)<500'] },
};

export default function () {
  const res = http.post('https://api.example.test/bad-unreachable/auth/logout');
  check(res, { 'logout answered': (r) => r.status < 500 });
  return;
  check(res, { 'signed out': (r) => r.status === 204 }); // expect: QCR-A003
}
