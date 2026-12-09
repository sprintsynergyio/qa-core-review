import http from 'k6/http';
import { check, sleep } from 'k6';

export default function () { // expect: QCR-K001
  const res = http.get('https://api.example.test/bad-no-options/health');
  check(res, { 'healthy': (r) => r.status === 200 });
}
