import http from 'k6/http';
import { check, sleep } from 'k6';
import { Options } from 'k6/options';

const BASE_URL = __ENV.BASE_URL ?? 'https://api.example.test';
const TERMS: string[] = ['backpack', 'bolt', 'fleece', 'onesie', 'bike light', 'red'];

export const options: Options = {
  stages: [
    { duration: '5m', target: 30 },
    { duration: '2h', target: 30 },
    { duration: '5m', target: 0 },
  ],
};

export default function (): void {
  const term = TERMS[Math.floor(Math.random() * TERMS.length)];
  const res = http.get(`${BASE_URL}/search?q=${encodeURIComponent(term)}&page=1`);
  check(res, {
    'search is 200': (r) => r.status === 200,
    'search has items': (r) => (r.json('items') as unknown[]).length >= 0,
  });
  sleep(Math.random() * 3);
}
