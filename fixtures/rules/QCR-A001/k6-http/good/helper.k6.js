import http from 'k6/http';
import { check, fail, sleep } from 'k6';

export const options = {
  vus: 5,
  duration: '1m',
  thresholds: { http_req_failed: ['rate<0.01'], http_req_duration: ['p(95)<500'] },
};

function expectOk(res) {
  check(res, { 'status is 200': (r) => r.status === 200 });
}

export default function () {
  expectOk(http.get('https://api.example.test/good-helper/cart'));
  const res = http.get('https://api.example.test/good-helper/me');
  if (res.status !== 200) fail('profile is down');
  sleep(1);
}
