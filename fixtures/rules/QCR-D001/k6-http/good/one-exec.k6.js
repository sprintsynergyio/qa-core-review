import http from 'k6/http';
import { check, sleep } from 'k6';

export const options = {
  scenarios: {
    home: { executor: 'constant-vus', exec: 'home', vus: 5, duration: '1m' },
    peak: { executor: 'constant-vus', exec: 'home', vus: 50, duration: '1m', startTime: '1m' },
  },
  thresholds: { http_req_failed: ['rate<0.01'] },
};

export function home() {
  check(http.get('https://api.example.test/good-one-exec/home'), { 'home is 200': (r) => r.status === 200 });
  sleep(1);
}
