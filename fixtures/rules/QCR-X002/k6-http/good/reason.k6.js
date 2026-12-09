import http from 'k6/http';
import { check, sleep } from 'k6';

// qa-core-review-disable-next-line QCR-K001 -- thresholds come from config/thresholds.json with --config
export default function () {
  check(http.get('https://api.example.test/good-reason/'), { 'home is 200': (r) => r.status === 200 });
}
