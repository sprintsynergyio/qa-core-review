import * as k6 from 'k6';
import http from 'k6/http';

export { options } from './lib/options.js';

export default function () {
  const res = http.get('https://api.example.test/stores');
  k6.check(res, { 'stores answered': (r) => r.status === 200 });
  k6.sleep(1);
}
