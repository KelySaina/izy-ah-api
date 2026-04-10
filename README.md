# EventHub — Event Schedule Platform

A real-time, microservice-based backend platform for managing event schedules. Consumed by third-party applications via a federated GraphQL API.

## Architecture

- **7 microservices** with Apollo Federation v2
- **NestJS + TypeScript** runtime
- **PostgreSQL** per service (PostGIS for locations)
- **NATS JetStream** for async event-driven communication
- **Redis** for caching, rate limiting, and pub/sub
- **gRPC** for synchronous inter-service calls

```
Third-Party Apps → API Gateway (4000) → Auth (4001) | Events (4002) | Locations (4003) | Attendance (4004) | Notifications (4005) | Payments (4006)
```

## Quick Start

```bash
# 1. Clone and setup
cp .env.example .env
bash scripts/setup.sh

# 2. Start infrastructure
docker compose up -d

# 3. Start all services
npm run dev

# 4. Open GraphQL Playground
open http://localhost:4000/graphql
```

## Services

| Service | Port | Database | Description |
|---------|------|----------|-------------|
| API Gateway | 4000 | — | Federation router, auth verification, rate limiting |
| Auth | 4001 (+gRPC 50051) | auth_db | Users, JWT, API keys |
| Events | 4002 | events_db | CRUD, status machine, recurrence |
| Locations | 4003 | locations_db (PostGIS) | Venues, geo-queries |
| Attendance | 4004 | attendance_db | Registration, waitlist, capacity |
| Notifications | 4005 | notifications_db | Subscriptions, webhooks |
| Payments | 4006 | payments_db | Cotisation, PAF, refunds |

## Project Structure

```
eventhub/
├── packages/           # Shared code
│   ├── shared-types/   # Enums, domain event interfaces
│   └── shared-utils/   # Pagination, slug, crypto helpers
├── protos/             # gRPC proto definitions
├── services/           # Microservices
│   ├── api-gateway/
│   ├── auth-service/
│   ├── event-service/
│   ├── location-service/
│   ├── attendance-service/
│   ├── notification-service/
│   └── payment-service/
├── scripts/            # Setup, seed, proto generation
├── docker-compose.yml
├── turbo.json          # Monorepo orchestration
└── tsconfig.base.json
```

## Key Features

- **Federated GraphQL** — single unified schema from 6 subgraphs
- **Real-time** — GraphQL subscriptions via WebSocket
- **Geo search** — find events near a location (PostGIS)
- **Waitlist** — automatic waitlisting and promotion when capacity is reached
- **Flexible pricing** — FREE, COTISATION (fixed fee), PAF (shared cost)
- **Webhooks** — HMAC-signed delivery with retry and circuit breaker
- **Event-driven** — NATS JetStream for inter-service communication
- **API keys** — scoped access for third-party integrations

## Testing

```bash
npm run test          # Unit tests
npm run test:e2e      # End-to-end tests
```

## Environment Variables

See [.env.example](.env.example) for all configuration options.
