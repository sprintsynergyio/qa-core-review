import http from 'k6/http';
import { check, sleep } from 'k6';

export const options = {
  vus: 10,
  duration: '5m',
  thresholds: { http_req_failed: [{ threshold: 'rate<0.01', abortOnFail: true }] },
};

export default function () {
  check(http.get('https://api.example.test/good-abort/products'), { 'products are 200': (r) => r.status === 200 });
  sleep(1);
}
