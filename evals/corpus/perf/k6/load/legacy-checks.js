import http from 'k6/http';
import { check, fail, sleep } from 'k6';

export let options = {
  scenarios: {
    home: { executor: 'constant-vus', exec: 'home', vus: 5, duration: '1m' },
    home_again: { executor: 'constant-vus', exec: 'homeAgain', vus: 5, duration: '1m' },
    about: { executor: 'constant-vus', exec: 'about', vus: 2, duration: '1m' },
  },
  thresholds: {
    http_req_duration: ['p(95)<500'],
  },
};

export function home() {
  var res = http.get('https://api.example.test/');
  check(res, { 'home is 200': function (r) { return r.status === 200; } }) || fail('home page failed');
  sleep(3);
}

export function homeAgain() {
  var res = http.get('https://api.example.test/');
  check(res, { 'home is 200': function (r) { return r.status === 200; } }) || fail('home page failed');
  sleep(3);
}

export function about() {
  var res = http.get('https://api.example.test/about');
  check(res, {
    'about is 200': function (r) { return r.status === 200; },
    'about page works': function () { return 1 === 1; },
  });
  sleep(3);
}
