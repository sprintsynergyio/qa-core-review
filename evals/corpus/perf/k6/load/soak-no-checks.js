import http from 'k6/http';
import { sleep } from 'k6';

const BASE_URL = __ENV.BASE_URL || 'https://api.example.test';

export const options = {
  vus: 40,
  duration: '4h',
};

export default function () {
  http.get(`${BASE_URL}/products`);
  sleep(2);
  http.get(`${BASE_URL}/products/42`);
  sleep(3);
  const res = http.get(`${BASE_URL}/cart`);
  console.log(`cart answered with ${res.status}`);
  sleep(5);
}
