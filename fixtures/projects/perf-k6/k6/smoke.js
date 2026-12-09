import http from 'k6/http';
import { check } from 'k6';

export const options = {
  vus: 1,
  iterations: 1,
  thresholds: { http_req_failed: ['rate==0'] },
};

export default function () {
  http.get('https://api.example.test/health');
}

export function teardown() {
  check(http.get('https://api.example.test/health'), { 'still up': (r) => r.status === 200 });
}
