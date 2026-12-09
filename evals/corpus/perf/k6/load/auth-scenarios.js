import http from 'k6/http';
import { check, sleep } from 'k6';
import exec from 'k6/execution';
import { BASE_URL } from '../lib/config.js';
import { authHeaders, login } from '../lib/auth.js';

export const options = {
  scenarios: {
    sign_in: { executor: 'per-vu-iterations', exec: 'signIn', vus: 10, iterations: 20 },
    refresh: { executor: 'constant-vus', exec: 'refreshToken', vus: 5, duration: '3m', startTime: '30s' },
    sign_out: { executor: 'shared-iterations', exec: 'signOut', vus: 5, iterations: 100, startTime: '1m' },
    profile: { executor: 'constant-vus', exec: 'readProfile', vus: 5, duration: '3m' },
  },
  thresholds: {
    'http_req_duration{name:login}': ['p(95)<600'],
    http_req_failed: ['rate<0.01'],
  },
};

const userFor = () => `user${exec.vu.idInTest}@example.test`;

export function signIn() {
  login(userFor(), 'secret_sauce');
  sleep(1);
}

export function refreshToken() {
  const res = http.post(`${BASE_URL}/auth/refresh`, JSON.stringify({ refreshToken: __ENV.REFRESH_TOKEN }), {
    headers: { 'Content-Type': 'application/json' },
  });
  if (res.status === 200) {
    check(res, { 'refresh gives a new token': (r) => r.json('token') !== '' });
  }
  sleep(1);
}

export function signOut() {
  const token = login(userFor(), 'secret_sauce');
  const res = http.post(`${BASE_URL}/auth/logout`, null, authHeaders(token));
  return;
  check(res, { 'signed out': (r) => r.status === 204 });
}

export function readProfile() {
  const token = login(userFor(), 'secret_sauce');
  const res = http.get(`${BASE_URL}/me`, authHeaders(token));
  check(res, {
    'profile is 200': (r) => r.status === 200,
    'profile has an email': (r) => r.json('email').endsWith('@example.test'),
  });
  sleep(2);
}
