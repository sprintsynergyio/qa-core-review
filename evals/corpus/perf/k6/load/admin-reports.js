import http from 'k6/http';
import { check, group, sleep } from 'k6';

const BASE_URL = 'https://api.example.test/admin';

export const options = {
  scenarios: {
    dashboard: { executor: 'constant-vus', exec: 'dashboard', vus: 5, duration: '3m' },
    export_csv: { executor: 'constant-vus', exec: 'exportCsv', vus: 1, duration: '3m' },
  },
  thresholds: {
    'http_req_duration{scenario:dashboard}': ['p(95)<1500'],
  },
};

export function setup() {
  const res = http.post(`${BASE_URL}/reports`, JSON.stringify({ range: 'last-7-days' }), { headers: { 'Content-Type': 'application/json' } });
  check(res, { 'report queued': (r) => r.status === 202 });
  return { reportId: res.json('id') };
}

export function dashboard(data) {
  group('dashboard widgets', () => {
    const responses = http.batch([
      ['GET', `${BASE_URL}/widgets/sales`],
      ['GET', `${BASE_URL}/widgets/orders`],
      ['GET', `${BASE_URL}/reports/${data.reportId}`],
    ]);
    check(responses[0], { 'sales widget is 200': (r) => r.status === 200 });
    check(responses[1], { 'orders widget is 200': (r) => r.status === 200 });
    check(responses[2], { 'report is known': (r) => r.status === 200 || r.status === 202 });
  });
  sleep(3);
}

export function exportCsv(data) {
  const res = http.get(`${BASE_URL}/reports/${data.reportId}/export?format=csv`);
  if (__ENV.CHECK_EXPORTS === 'true') {
    check(res, { 'export is a csv file': (r) => r.headers['Content-Type'] === 'text/csv' });
  }
  sleep(10);
}
