import http from 'k6/http';
import { check } from 'k6';
import { BASE_URL, options as baseOptions } from '../lib/config.js';

export const options = {
  ...baseOptions,
  vus: 30,
};

export default function () {
  const res = http.get(`${BASE_URL}/stores?near=10115`);
  check(res, { 'stores are listed': (r) => r.status === 200 });
}
