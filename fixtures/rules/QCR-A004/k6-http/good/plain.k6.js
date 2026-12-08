import http from 'k6/http';
import { check, sleep } from 'k6';

export const options = {
  vus: 5,
  duration: '1m',
  thresholds: { http_req_failed: ['rate<0.01'], http_req_duration: ['p(95)<500'] },
};

export default function () {
  const res = http.post('https://api.example.test/good-plain/auth/refresh');
  check(res, { 'refresh is 200': (r) => r.status === 200 });
  if (res.status === 200) {
    check(res, { 'new token': (r) => r.json('token') !== '' });
  }
  sleep(1);
}
