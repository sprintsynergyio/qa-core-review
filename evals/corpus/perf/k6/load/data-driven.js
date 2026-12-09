import http from 'k6/http';
import { check, sleep } from 'k6';
import { SharedArray } from 'k6/data';
import exec from 'k6/execution';
import papaparse from 'https://jslib.k6.io/papaparse/5.1.1/index.js';

const users = new SharedArray('users', () => papaparse.parse(open('../data/users.csv'), { header: true }).data);

export const options = {
  vus: 25,
  iterations: 500,
  thresholds: {
    http_req_failed: ['rate<0.01'],
    'http_req_duration{name:login}': ['p(95)<700', 'avg<300'],
  },
};

export default function () {
  const user = users[exec.scenario.iterationInTest % users.length];
  const res = http.post('https://api.example.test/auth/login', JSON.stringify({ username: user.username, password: user.password }), {
    headers: { 'Content-Type': 'application/json' },
    tags: { name: 'login' },
  });
  const expected = user.locked === 'true' ? 423 : 200;
  check(res, {
    'login answers as expected for the user': (r) => r.status === expected,
  });
  if (res.status === 200) {
    const me = http.get('https://api.example.test/me', { headers: { Authorization: `Bearer ${res.json('token')}` } });
    check(me, { 'profile belongs to the user': (r) => r.json('username') === user.username });
  }
  sleep(0.5);
}
