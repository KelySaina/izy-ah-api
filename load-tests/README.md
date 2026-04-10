# Load Testing

## Prerequisites

Install [k6](https://k6.io/docs/getting-started/installation/):

```bash
# macOS
brew install k6

# Windows (choco)
choco install k6

# Docker
docker pull grafana/k6
```

## Running Tests

### Standard Load Test
Ramps from 10 to 100 concurrent users over ~7 minutes:

```bash
k6 run load-tests/k6-load-test.js
```

### Spike Test
Simulates a sudden traffic spike (10 → 200 requests/sec):

```bash
k6 run load-tests/k6-spike-test.js
```

### Custom Base URL

```bash
k6 run -e BASE_URL=https://staging.example.com load-tests/k6-load-test.js
```

## Thresholds

| Metric | Target |
|--------|--------|
| p95 response time | < 500ms |
| p99 response time | < 1000ms |
| Error rate | < 5% |
