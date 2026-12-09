import http from 'k6/http';
import { check, fail } from 'k6';
import { BASE_URL } from './config.js';

export function login(username, password) {
  const res = http.post(`${BASE_URL}/auth/login`, JSON.stringify({ username, password }), {
    headers: { 'Content-Type': 'application/json' },
    tags: { name: 'login' },
  });
  const ok = check(res, {
    'login status is 200': (r) => r.status === 200,
    'login returns a token': (r) => typeof r.json('token') === 'string',
  });
  if (!ok) {
    fail(`login failed for ${username}: ${res.status}`);
  }
  return res.json('token');
}

export function authHeaders(token) {
  return { headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' } };
}
