import http from 'k6/http';
import { check as verify, sleep } from 'k6';

const sharedThresholds = { http_req_duration: ['p(90)<800'] };

export const options = {
  vus: 10,
  duration: '5m',
  thresholds: sharedThresholds,
};

export default function () {
  http.get('https://api.example.test/orders');
  sleep(1);
}

export function unused() {
  verify(http.get('https://api.example.test/'), { 'never runs': (r) => r.status === 200 });
}
