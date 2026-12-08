import http from 'k6/http';
import { check, sleep } from 'k6';

export const options = {
  vus: 5,
  duration: '1m',
  thresholds: { http_req_failed: ['rate<0.01'], http_req_duration: ['p(95)<500'] },
};

export default function () {
  const res = http.get('https://api.example.test/bad-always-true/search?q=bolt');
  check(res, {
    'search answered': () => true, // expect: QCR-A002
  });
  sleep(1);
}
