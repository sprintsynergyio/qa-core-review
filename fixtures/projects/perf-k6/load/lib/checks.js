import { check } from 'k6';

export function expectCreated(res) {
  return check(res, { 'created': (r) => r.status === 201 });
}
