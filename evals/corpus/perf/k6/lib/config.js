export const BASE_URL = __ENV.BASE_URL || 'https://api.example.test';

export const defaultThresholds = {
  http_req_failed: ['rate<0.01'],
  http_req_duration: ['p(95)<500', 'p(99)<1500'],
};

export const options = {
  vus: 10,
  duration: '1m',
  thresholds: defaultThresholds,
};
