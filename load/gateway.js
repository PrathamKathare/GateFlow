// k6 load test. Started by load/run.mjs, which creates the API, key and policies.
import { check } from 'k6';
import http from 'k6/http';
import { Counter } from 'k6/metrics';

const { TARGET, KEY, MODE } = __ENV;
const admitted = new Counter('admitted');
const refused = new Counter('refused');

export const options =
  MODE === 'accuracy'
    ? // Far more requests than the limit, from 100 users at once.
      {
        scenarios: {
          burst: { executor: 'shared-iterations', vus: 100, iterations: 5000, maxDuration: '50s' },
        },
      }
    : {
        stages: [
          { duration: '10s', target: 50 },
          { duration: '30s', target: 50 },
          { duration: '5s', target: 0 },
        ],
        summaryTrendStats: ['avg', 'med', 'p(95)', 'p(99)', 'max'],
      };

export default function () {
  const res = http.get(`${TARGET}/products`, { headers: { 'x-api-key': KEY } });
  if (res.status === 200) admitted.add(1);
  if (res.status === 429) refused.add(1);
  check(res, { 'answered 200 or 429': (r) => r.status === 200 || r.status === 429 });
}
