import { check } from 'k6';

export function expectStatus(res, status, name) {
  return check(res, {
    [`${name} status is ${status}`]: (r) => r.status === status,
  });
}

export function expectJson(res, name) {
  return check(res, {
    [`${name} is JSON`]: (r) => (r.headers['Content-Type'] || '').includes('application/json'),
  });
}
