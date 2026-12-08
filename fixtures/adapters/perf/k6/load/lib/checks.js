import { check } from 'k6';

export function expectOk(res) {
  return check(res, { 'status is 200': (r) => r.status === 200 });
}

export function describeResponse(res) {
  return `${res.status} ${res.url}`;
}
