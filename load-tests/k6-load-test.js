import http from 'k6/http';
import { check, sleep, group } from 'k6';
import { Rate, Trend } from 'k6/metrics';

const BASE_URL = __ENV.BASE_URL || 'http://localhost:4000';

const errorRate = new Rate('errors');
const eventQueryDuration = new Trend('event_query_duration');

export const options = {
  stages: [
    { duration: '30s', target: 10 },   // Ramp up to 10 users
    { duration: '1m', target: 50 },     // Ramp up to 50 users
    { duration: '2m', target: 50 },     // Stay at 50 users
    { duration: '1m', target: 100 },    // Ramp up to 100 users
    { duration: '2m', target: 100 },    // Stay at 100 users
    { duration: '30s', target: 0 },     // Ramp down
  ],
  thresholds: {
    http_req_duration: ['p(95)<500', 'p(99)<1000'],
    errors: ['rate<0.05'],
    event_query_duration: ['p(95)<300'],
  },
};

const GRAPHQL_URL = `${BASE_URL}/graphql`;

function graphql(query, variables = {}) {
  const payload = JSON.stringify({ query, variables });
  return http.post(GRAPHQL_URL, payload, {
    headers: { 'Content-Type': 'application/json' },
  });
}

export default function () {
  group('Health Check', () => {
    const res = http.get(`${BASE_URL}/health`);
    check(res, {
      'health status 200': (r) => r.status === 200,
      'health status ok': (r) => JSON.parse(r.body).status === 'ok',
    });
  });

  group('Query: upcomingEvents', () => {
    const start = Date.now();
    const res = graphql(`
      query {
        upcomingEvents(first: 10) {
          id
          title
          slug
          startDate
          status
          currentAttendees
          spotsRemaining
        }
      }
    `);

    eventQueryDuration.add(Date.now() - start);
    const success = check(res, {
      'upcomingEvents status 200': (r) => r.status === 200,
      'upcomingEvents has data': (r) => {
        const body = JSON.parse(r.body);
        return body.data && !body.errors;
      },
    });
    errorRate.add(!success);
  });

  group('Query: events with filter', () => {
    const res = graphql(`
      query($filter: EventFilterInput, $first: Int) {
        events(filter: $filter, first: $first) {
          edges {
            node {
              id
              title
              type
              status
              pricingType
            }
          }
          pageInfo {
            hasNextPage
            endCursor
          }
          totalCount
        }
      }
    `, {
      filter: { isPublic: true, status: ['PUBLISHED', 'CONFIRMED'] },
      first: 20,
    });

    const success = check(res, {
      'events query status 200': (r) => r.status === 200,
      'events query no errors': (r) => !JSON.parse(r.body).errors,
    });
    errorRate.add(!success);
  });

  group('Query: single event by slug', () => {
    const res = graphql(`
      query {
        event(slug: "test-event") {
          id
          title
          description
          startDate
          endDate
          status
          currentAttendees
          maxAttendees
          isConfirmed
          isFull
        }
      }
    `);

    check(res, {
      'event query status 200': (r) => r.status === 200,
    });
  });

  group('Query: __typename (introspection)', () => {
    const res = graphql(`{ __typename }`);
    check(res, {
      'introspection OK': (r) => r.status === 200,
    });
  });

  sleep(1);
}

export function handleSummary(data) {
  return {
    stdout: textSummary(data, { indent: '  ', enableColors: true }),
    'load-test-results.json': JSON.stringify(data, null, 2),
  };
}

function textSummary(data, options) {
  // k6 built-in summary
  return JSON.stringify({
    metrics: {
      http_req_duration_p95: data.metrics?.http_req_duration?.values?.['p(95)'],
      http_req_duration_p99: data.metrics?.http_req_duration?.values?.['p(99)'],
      error_rate: data.metrics?.errors?.values?.rate,
      requests_total: data.metrics?.http_reqs?.values?.count,
    },
  }, null, 2);
}
