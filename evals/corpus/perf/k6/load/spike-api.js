import http from 'k6/http';

export const options = {
  scenarios: {
    spike: {
      executor: 'ramping-arrival-rate',
      startRate: 10,
      timeUnit: '1s',
      preAllocatedVUs: 50,
      maxVUs: 400,
      stages: [
        { target: 10, duration: '1m' },
        { target: 300, duration: '30s' },
        { target: 300, duration: '2m' },
        { target: 10, duration: '30s' },
      ],
    },
  },
  thresholds: {
    http_req_failed: ['rate<0.05'],
    http_req_duration: ['p(90)<1000', 'max<5000'],
    dropped_iterations: ['count<100'],
  },
};

export default function () {
  http.get('https://api.example.test/products?sort=popular');
  http.get('https://api.example.test/banners/home');
}
