import http from 'k6/http';
import { check, sleep } from 'k6';

export const options = {
  scenarios: {
    home: { executor: 'constant-vus', exec: 'home', vus: 5, duration: '1m' },
    again: { executor: 'constant-vus', exec: 'homeAgain', vus: 5, duration: '1m' },
  },
  thresholds: { http_req_failed: ['rate<0.01'] },
};

export function home() {
  check(http.get('https://api.example.test/'), { 'home is 200': (r) => r.status === 200 });
  sleep(1);
}

export function homeAgain() { // expect: QCR-D001
  check(http.get('https://api.example.test/'), { 'home is 200': (r) => r.status === 200 });
  sleep(1);
}
