import http from 'k6/http';
import { check, sleep } from 'k6';

export const options = { vus: 5, duration: '1m', thresholds: { checks: ['rate>0.99'] } };

export default function () {
  const items = http.get('https://api.example.test/bad-loop/inventory').json('items') || [];
  items.forEach((item) => {
    check(item, { 'stock is set': (i) => i.quantity > 0 }); // expect: QCR-A004
  });
  sleep(1);
}
