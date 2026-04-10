🎯 EventHub — Event Schedule Platform

## Product Specification & Implementation Guide

> A real-time, microservice-based backend platform for managing event schedules. Designed to be consumed by third-party applications via a federated GraphQL API.

---

## Table of Contents

- [1. Product Overview](#1-product-overview)
- [2. Architecture Overview](#2-architecture-overview)
- [3. Technology Stack](#3-technology-stack)
- [4. Microservice Decomposition](#4-microservice-decomposition)
  - [4.1 API Gateway](#41-api-gateway)
  - [4.2 Auth Service](#42-auth-service)
  - [4.3 Event Service](#43-event-service)
  - [4.4 Location Service](#44-location-service)
  - [4.5 Attendance Service](#45-attendance-service)
  - [4.6 Notification Service](#46-notification-service)
  - [4.7 Payment Service](#47-payment-service)
- [5. Data Models](#5-data-models)
- [6. GraphQL Schema](#6-graphql-schema)
  - [6.1 Federated Schema Design](#61-federated-schema-design)
  - [6.2 Queries](#62-queries)
  - [6.3 Mutations](#63-mutations)
  - [6.4 Subscriptions (Real-time)](#64-subscriptions-real-time)
- [7. Real-time Architecture](#7-real-time-architecture)
- [8. Inter-Service Communication](#8-inter-service-communication)
- [9. Authentication &amp; Authorization](#9-authentication--authorization)
- [10. Business Logic &amp; Rules](#10-business-logic--rules)
- [11. Third-Party Integration Contract](#11-third-party-integration-contract)
- [12. Infrastructure &amp; DevOps](#12-infrastructure--devops)
- [13. Project Structure](#13-project-structure)
- [14. Error Handling Strategy](#14-error-handling-strategy)
- [15. Testing Strategy](#15-testing-strategy)
- [16. Implementation Phases](#16-implementation-phases)
- [17. Appendix](#17-appendix)

---

## 1. Product Overview

### What is EventHub?

EventHub is a backend-as-a-service platform that allows third-party applications to create, manage, and consume event schedules in real-time. It handles the full lifecycle of events — from creation to completion — including location management, attendance tracking, capacity enforcement, waitlisting, and flexible pricing models.

### Core Domain Concepts

| Concept                | Description                                                                                                                                 |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| **Event**        | A scheduled gathering with a type, location, time, capacity constraints, and pricing model                                                  |
| **Location**     | A physical or virtual venue where events take place, with geolocation support                                                               |
| **Attendance**   | The relationship between a user and an event, tracking registration status and payment                                                      |
| **Pricing**      | Three models:`FREE` (no cost), `COTISATION` (fixed membership/entry fee), `PAF` (Participation Aux Frais — shared cost contribution) |
| **Organizer**    | A user who creates and manages events                                                                                                       |
| **API Consumer** | A third-party application that integrates with EventHub via GraphQL and API keys                                                            |

### Key Capabilities

- **CRUD operations** on events, locations, and attendance
- **Real-time updates** via GraphQL Subscriptions (WebSocket)
- **Geo-based search** — find events near a location within a radius
- **Capacity management** — minimum attendees for confirmation, maximum for cap, automatic waitlisting
- **Flexible pricing** — free, fixed fee (cotisation), or shared cost (PAF)
- **Recurring events** — RRULE-based recurrence patterns
- **Webhook delivery** — push event lifecycle notifications to third-party servers
- **API key authentication** — scoped access for third-party consumers
- **Federated GraphQL** — each microservice owns its part of the schema

---

## 2. Architecture Overview

EventHub follows a **microservice architecture** with **Apollo Federation v2** as the GraphQL composition layer. Each service owns its domain, its database, and its portion of the federated GraphQL schema.

```
                          ┌─────────────────────────────────────────┐
                          │            Third-Party Apps             │
                          │   (Mobile, Web, IoT, Dashboards, etc.) │
                          └──────────────────┬──────────────────────┘
                                             │
                                     GraphQL / WSS
                                             │
                          ┌──────────────────▼──────────────────────┐
                          │           API Gateway Service           │
                          │     (Apollo Router / Federation v2)     │
                          │   - Schema composition & routing        │
                          │   - Auth verification (JWT / API Key)   │
                          │   - Rate limiting (Redis)               │
                          │   - Query complexity analysis           │
                          │   - Subscription proxy (WebSocket)      │
                          └──┬─────┬─────┬─────┬──────┬─────┬──────┘
                             │     │     │     │      │     │
                    gRPC/HTTP│     │     │     │      │     │
              ┌──────────────┘     │     │     │      │     └──────────────┐
              │          ┌─────────┘     │     │      └────────┐          │
              ▼          ▼               ▼     ▼               ▼          ▼
     ┌────────────┐ ┌─────────┐ ┌────────────┐ ┌────────────┐ ┌──────────────┐ ┌─────────────┐
     │   Auth     │ │  Event  │ │  Location  │ │ Attendance │ │ Notification │ │   Payment   │
     │  Service   │ │ Service │ │  Service   │ │  Service   │ │   Service    │ │   Service   │
     └─────┬──────┘ └────┬────┘ └─────┬──────┘ └─────┬──────┘ └──────┬───────┘ └──────┬──────┘
           │              │            │              │               │                │
     ┌─────▼──────┐ ┌────▼────┐ ┌─────▼──────┐ ┌─────▼──────┐ ┌─────▼────┐    ┌──────▼──────┐
     │ PostgreSQL │ │PostgreSQL│ │ PostgreSQL │ │ PostgreSQL │ │  Redis   │    │ PostgreSQL  │
     │  (auth)    │ │ (events) │ │  (geo)     │ │(attendance)│ │ (pub/sub)│    │ (payments)  │
     └────────────┘ └─────────┘ └────────────┘ └────────────┘ └──────��───┘    └─────────────┘
                                                      │
                          ┌───────────────────────────┘
                          │
                ┌─────────▼──────────┐
                │   Message Broker   │
                │   (NATS / Redis    │
                │    Streams)        │
                └────────────────────┘

  All services publish domain events to the message broker.
  Notification Service and other consumers subscribe to relevant topics.
```

### Architecture Principles

1. **Database per service** — Each microservice owns its data store. No shared databases.
2. **Event-driven communication** — Services communicate asynchronously via domain events on a message broker (NATS or Redis Streams).
3. **Synchronous when necessary** — gRPC for low-latency, request-response calls between services (e.g., gateway → auth for token verification).
4. **Federated GraphQL** — Each service exposes a subgraph. The gateway composes them into a single unified schema.
5. **Eventual consistency** — Between services, data is eventually consistent. Each service maintains its own read models where needed.
6. **Idempotency** — All mutations support idempotency keys to handle retries safely.
7. **Zero trust** — Every inter-service call is authenticated. Services validate tokens/API keys independently.

---

## 3. Technology Stack

| Layer                       | Technology                           | Rationale                                                                      |
| --------------------------- | ------------------------------------ | ------------------------------------------------------------------------------ |
| **Runtime**           | Node.js 20+ (TypeScript 5+)          | Async-first, excellent for I/O-bound + real-time workloads                     |
| **Framework**         | NestJS 10+                           | Modular, built-in GraphQL + WebSocket + microservice support, DI container     |
| **GraphQL**           | Apollo Federation v2 + Apollo Router | Industry-standard federation, supergraph composition, subscription support     |
| **Database**          | PostgreSQL 16+                       | Relational integrity, JSONB for flexible data, PostGIS for geolocation         |
| **ORM**               | Prisma 5+                            | Type-safe database access, migration system, introspection                     |
| **Message Broker**    | NATS JetStream                       | Lightweight, high-performance, at-least-once delivery, built for microservices |
| **Cache / Pub-Sub**   | Redis 7+                             | Caching, rate limiting, real-time pub/sub for subscriptions                    |
| **Inter-service RPC** | gRPC (via @grpc/grpc-js)             | Low-latency binary protocol for synchronous calls                              |
| **Auth**              | JWT (access + refresh) + API Keys    | JWT for user sessions, API keys (hashed, scoped) for 3rd-party apps            |
| **Validation**        | class-validator + class-transformer  | DTO validation, transformation, sanitization                                   |
| **Containerization**  | Docker + Docker Compose              | Consistent environments, one-command local setup                               |
| **Orchestration**     | Kubernetes (production)              | Horizontal scaling, service discovery, health checks                           |
| **CI/CD**             | GitHub Actions                       | Build, test, lint, security scan, deploy pipelines                             |
| **Monitoring**        | Prometheus + Grafana                 | Metrics collection and visualization                                           |
| **Logging**           | Pino (structured JSON)               | High-performance structured logging                                            |
| **Tracing**           | OpenTelemetry                        | Distributed tracing across microservices                                       |

---

## 4. Microservice Decomposition

### 4.1 API Gateway

**Responsibility:** Single entry point for all third-party consumers. Composes the federated GraphQL schema, handles authentication, rate limiting, and query complexity analysis.

| Aspect              | Detail                                                    |
| ------------------- | --------------------------------------------------------- |
| **Type**      | Apollo Router (Rust-based) or NestJS with @apollo/gateway |
| **Port**      | 4000                                                      |
| **Database**  | None (stateless)                                          |
| **Cache**     | Redis — for rate limiting counters and response caching  |
| **Protocols** | HTTP (queries/mutations), WebSocket (subscriptions)       |

**Responsibilities:**

- Compose supergraph from all subgraph schemas
- Route incoming GraphQL operations to the correct subgraph(s)
- Verify JWT tokens and API keys on every request (call Auth Service via gRPC)
- Enforce rate limits per API key / per IP (Redis sliding window)
- Analyze query complexity and reject abusive queries (depth limit: 10, complexity limit: 1000)
- Proxy WebSocket connections for GraphQL subscriptions
- Add request tracing headers (OpenTelemetry)
- CORS configuration per allowed origin

**Key Configuration:**

```yaml
# supergraph config
subgraphs:
  auth:
    routing_url: http://auth-service:4001/graphql
  events:
    routing_url: http://event-service:4002/graphql
  locations:
    routing_url: http://location-service:4003/graphql
  attendance:
    routing_url: http://attendance-service:4004/graphql
  notifications:
    routing_url: http://notification-service:4005/graphql
  payments:
    routing_url: http://payment-service:4006/graphql
```

---

### 4.2 Auth Service

**Responsibility:** User identity management, authentication, authorization, and API key lifecycle.

| Aspect                     | Detail                                                                        |
| -------------------------- | ----------------------------------------------------------------------------- |
| **Port**             | 4001 (GraphQL subgraph) + 50051 (gRPC)                                        |
| **Database**         | PostgreSQL (`auth_db`)                                                      |
| **Publishes Events** | `user.registered`, `user.updated`, `apikey.created`, `apikey.revoked` |
| **Consumes Events**  | None                                                                          |

**Data Model:**

```
┌─────────────────────────────────────────┐
│ users                                   │
├─────────────────────────────────────────┤
│ id            UUID PRIMARY KEY          │
│ email         VARCHAR(255) UNIQUE       │
│ password_hash VARCHAR(255)              │
│ name          VARCHAR(255)              │
│ role          ENUM(UserRole)            │
│ is_active     BOOLEAN DEFAULT true      │
│ created_at    TIMESTAMPTZ              │
│ updated_at    TIMESTAMPTZ              │
└─────────────────────────────────────────┘

┌─────────────────────────────────────────┐
│ api_keys                                │
├─────────────────────────────────────────┤
│ id            UUID PRIMARY KEY          │
│ user_id       UUID FK → users           │
│ name          VARCHAR(255)              │
│ key_hash      VARCHAR(255)              │
│ key_prefix    VARCHAR(8)                │
│ scopes        TEXT[] (array)            │
│ is_active     BOOLEAN DEFAULT true      │
│ expires_at    TIMESTAMPTZ NULLABLE      │
│ last_used_at  TIMESTAMPTZ NULLABLE      │
│ created_at    TIMESTAMPTZ              │
└─────────────────────────────────────────┘

┌─────────────────────────────────────────┐
│ refresh_tokens                          │
├─────────────────────────────────────────┤
│ id            UUID PRIMARY KEY          │
│ user_id       UUID FK → users           │
│ token_hash    VARCHAR(255)              │
│ expires_at    TIMESTAMPTZ              │
│ is_revoked    BOOLEAN DEFAULT false     │
│ created_at    TIMESTAMPTZ              │
└─────────────────────────────────────────┘
```

**Subgraph Schema Contribution:**

```graphql
# Auth subgraph
extend schema @link(url: "https://specs.apollo.dev/federation/v2.0", import: ["@key", "@shareable"])

type User @key(fields: "id") {
  id: ID!
  email: String!
  name: String!
  role: UserRole!
  isActive: Boolean!
  createdAt: DateTime!
  updatedAt: DateTime!
}

type AuthPayload {
  accessToken: String!
  refreshToken: String!
  user: User!
}

type ApiKey {
  id: ID!
  name: String!
  prefix: String!
  scopes: [String!]!
  isActive: Boolean!
  expiresAt: DateTime
  lastUsedAt: DateTime
  createdAt: DateTime!
}

type ApiKeyWithSecret {
  apiKey: ApiKey!
  secret: String!
}

extend type Query {
  me: User!
  myApiKeys: [ApiKey!]!
}

extend type Mutation {
  register(email: String!, password: String!, name: String!): AuthPayload!
  login(email: String!, password: String!): AuthPayload!
  refreshToken(refreshToken: String!): AuthPayload!
  logout(refreshToken: String!): Boolean!
  createApiKey(name: String!, scopes: [String!]!, expiresInDays: Int): ApiKeyWithSecret!
  revokeApiKey(id: ID!): Boolean!
}
```

**gRPC Service Definition:**

```protobuf
// auth.proto
syntax = "proto3";
package auth;

service AuthService {
  rpc VerifyToken(VerifyTokenRequest) returns (VerifyTokenResponse);
  rpc VerifyApiKey(VerifyApiKeyRequest) returns (VerifyApiKeyResponse);
  rpc GetUser(GetUserRequest) returns (UserResponse);
}

message VerifyTokenRequest {
  string token = 1;
}

message VerifyTokenResponse {
  bool valid = 1;
  string user_id = 2;
  string role = 3;
}

message VerifyApiKeyRequest {
  string api_key = 1;
}

message VerifyApiKeyResponse {
  bool valid = 1;
  string user_id = 2;
  repeated string scopes = 3;
}

message GetUserRequest {
  string user_id = 1;
}

message UserResponse {
  string id = 1;
  string email = 2;
  string name = 3;
  string role = 4;
}
```

**Business Rules:**

- Passwords hashed with bcrypt (cost factor 12)
- Access tokens: JWT, 15-minute expiry, signed with RS256
- Refresh tokens: opaque, 7-day expiry, stored hashed, rotated on use
- API keys: generated with crypto-random bytes, stored as SHA-256 hash, prefix stored separately for identification
- Scopes: `events:read`, `events:write`, `locations:read`, `locations:write`, `attendance:read`, `attendance:write`, `webhooks:manage`
- Rate limit on login: 5 attempts per 15 minutes per email

---

### 4.3 Event Service

**Responsibility:** Full event lifecycle management — creation, updates, status transitions, recurrence, search, and filtering.

| Aspect                     | Detail                                                                                                                                      |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| **Port**             | 4002                                                                                                                                        |
| **Database**         | PostgreSQL (`events_db`)                                                                                                                  |
| **Publishes Events** | `event.created`, `event.updated`, `event.published`, `event.cancelled`, `event.confirmed`, `event.completed`, `event.deleted` |
| **Consumes Events**  | `attendance.count.changed` (to update `currentAttendees` denormalized counter)                                                          |

**Data Model:**

```
┌──────────────────────────────────────────────────┐
│ events                                           │
├──────────────────────────────────────────────────┤
│ id                  UUID PRIMARY KEY             │
│ title               VARCHAR(500) NOT NULL        │
│ description         TEXT                         │
│ slug                VARCHAR(500) UNIQUE NOT NULL  │
│ type                ENUM(EventType) NOT NULL     │
│ status              ENUM(EventStatus) DEFAULT    │
│                     'DRAFT'                      │
│ start_date          TIMESTAMPTZ NOT NULL         │
│ end_date            TIMESTAMPTZ                  │
│ recurrence          JSONB                        │
│ location_id         UUID NOT NULL                │
│ organizer_id        UUID NOT NULL                │
│ min_attendees       INT NOT NULL DEFAULT 1       │
│ max_attendees       INT                          │
│ current_attendees   INT NOT NULL DEFAULT 0       │
│ pricing_type        ENUM(PricingType) DEFAULT    │
│                     'FREE'                       │
│ price               DECIMAL(10,2)                │
│ currency            VARCHAR(3) DEFAULT 'EUR'     │
│ tags                TEXT[]                        │
│ images              JSONB DEFAULT '[]'           │
│ metadata            JSONB DEFAULT '{}'           │
│ is_public           BOOLEAN DEFAULT true         │
│ cancelled_reason    TEXT                          │
│ deleted_at          TIMESTAMPTZ                  │
│ created_at          TIMESTAMPTZ                  │
│ updated_at          TIMESTAMPTZ                  │
├──────────────────────────────────────────────────┤
│ INDEXES:                                         │
│ - idx_events_slug (slug)                         │
│ - idx_events_type (type)                         │
│ - idx_events_status (status)                     │
│ - idx_events_start_date (start_date)             │
│ - idx_events_location_id (location_id)           │
│ - idx_events_organizer_id (organizer_id)         │
│ - idx_events_pricing_type (pricing_type)         │
│ - idx_events_tags (tags) USING GIN              │
│ - idx_events_search (title, description)         │
│   USING GIN (to_tsvector('english', ...))        │
│ - idx_events_deleted_at (deleted_at)             │
│   WHERE deleted_at IS NULL                       │
└──────────────────────────────────────────────────┘
```

**Subgraph Schema Contribution:**

```graphql
extend schema @link(url: "https://specs.apollo.dev/federation/v2.0", import: ["@key", "@shareable", "@external", "@requires"])

type Event @key(fields: "id") {
  id: ID!
  title: String!
  description: String
  slug: String!
  type: EventType!
  status: EventStatus!
  startDate: DateTime!
  endDate: DateTime
  recurrence: JSON
  locationId: ID!
  organizerId: ID!
  organizer: User!
  minAttendees: Int!
  maxAttendees: Int
  currentAttendees: Int!
  pricingType: PricingType!
  price: Float
  currency: String!
  tags: [String!]!
  images: [String!]!
  metadata: JSON
  isPublic: Boolean!
  isConfirmed: Boolean!       # computed: currentAttendees >= minAttendees
  isFull: Boolean!            # computed: maxAttendees != null && currentAttendees >= maxAttendees
  spotsRemaining: Int         # computed: maxAttendees ? maxAttendees - currentAttendees : null
  createdAt: DateTime!
  updatedAt: DateTime!
}

# Extend User from Auth subgraph to add organized events
extend type User @key(fields: "id") {
  id: ID! @external
  organizedEvents(
    filter: EventFilterInput
    sort: EventSortInput
    first: Int = 20
    after: String
  ): EventConnection!
}

input CreateEventInput {
  title: String!
  description: String
  type: EventType!
  startDate: DateTime!
  endDate: DateTime
  recurrence: JSON
  locationId: ID!
  minAttendees: Int! = 1
  maxAttendees: Int
  pricingType: PricingType! = FREE
  price: Float
  currency: String = "EUR"
  tags: [String!]
  images: [String!]
  metadata: JSON
  isPublic: Boolean = true
}

input UpdateEventInput {
  title: String
  description: String
  type: EventType
  startDate: DateTime
  endDate: DateTime
  recurrence: JSON
  locationId: ID
  minAttendees: Int
  maxAttendees: Int
  pricingType: PricingType
  price: Float
  currency: String
  tags: [String!]
  images: [String!]
  metadata: JSON
  isPublic: Boolean
}

input EventFilterInput {
  type: [EventType!]
  status: [EventStatus!]
  pricingType: [PricingType!]
  city: String
  country: String
  tags: [String!]
  search: String
  startDateFrom: DateTime
  startDateTo: DateTime
  isPublic: Boolean
  organizerId: ID
  nearLocation: NearLocationInput
}

input NearLocationInput {
  latitude: Float!
  longitude: Float!
  radiusKm: Float! = 10
}

input EventSortInput {
  field: EventSortField! = START_DATE
  direction: SortDirection! = ASC
}

extend type Query {
  events(
    filter: EventFilterInput
    sort: EventSortInput
    first: Int = 20
    after: String
  ): EventConnection!
  event(id: ID, slug: String): Event
  upcomingEvents(first: Int = 10): [Event!]!
}

extend type Mutation {
  createEvent(input: CreateEventInput!): Event!
  updateEvent(id: ID!, input: UpdateEventInput!): Event!
  deleteEvent(id: ID!): Boolean!
  publishEvent(id: ID!): Event!
  cancelEvent(id: ID!, reason: String): Event!
}
```

**Event Status State Machine:**

```
                    ┌──────────┐
                    │  DRAFT   │
                    └────┬─────┘
                         │ publishEvent()
                         ▼
                    ┌──────────┐
          ┌─────── │ PUBLISHED│ ────────────┐
          │        └────┬─────┘             │
          │             │                   │
          │  cancelEvent()      currentAttendees >= minAttendees
          │             │                   │
          ▼             │                   ▼
    ┌───────────┐       │           ┌────────────┐
    │ CANCELLED │       │           │ CONFIRMED  │──── cancelEvent() ───► CANCELLED
    └───────────┘       │           └─────┬──────┘
                        │                 │
                        │    endDate reached / manual
                        │                 │
                        ▼                 ▼
                   ┌───────────┐   ┌───────────┐
                   │ POSTPONED │   │ COMPLETED  │
                   └─────┬─────┘   └────────────┘
                         │
                         │ republish
                         ▼
                    ┌──────────┐
                    │ PUBLISHED│
                    └──────────┘
```

**Business Rules:**

- Slug auto-generated from title + random suffix (e.g., `yoga-in-the-park-a3f8`)
- Events are soft-deleted (`deleted_at` timestamp); never hard-deleted
- `currentAttendees` is a denormalized counter updated via `attendance.count.changed` events from Attendance Service
- When `currentAttendees >= minAttendees` and status is `PUBLISHED`, auto-transition to `CONFIRMED` and publish `event.confirmed`
- Cancelling a `CONFIRMED` event requires a `reason`
- Full-text search on `title` + `description` using PostgreSQL `tsvector`
- Geo-filtering delegates to Location Service via federation (resolve `locationId` → filter by proximity)
- Recurring events store an RRULE-compatible JSON pattern; a `generateOccurrences(eventId, from, to)` query expands them
- `metadata` JSONB field allows 3rd-party apps to store custom key-value data (max 10KB)

---

### 4.4 Location Service

**Responsibility:** Venue management and geospatial queries using PostGIS.

| Aspect                     | Detail                                               |
| -------------------------- | ---------------------------------------------------- |
| **Port**             | 4003                                                 |
| **Database**         | PostgreSQL with PostGIS extension (`locations_db`) |
| **Publishes Events** | `location.created`, `location.updated`           |
| **Consumes Events**  | None                                                 |

**Data Model:**

```
┌─────────────────────────────────────────────────┐
│ locations                                       │
├─────────────────────────────────────────────────┤
│ id            UUID PRIMARY KEY                  │
│ name          VARCHAR(500) NOT NULL             │
│ address       VARCHAR(1000) NOT NULL            │
│ city          VARCHAR(255) NOT NULL             │
│ country       VARCHAR(3) NOT NULL               │
│ postal_code   VARCHAR(20)                       │
│ coordinates   GEOMETRY(Point, 4326) NOT NULL    │
│ place_id      VARCHAR(255)                      │
│ type          ENUM(LocationType) NOT NULL       │
│ capacity      INT                               │
│ metadata      JSONB DEFAULT '{}'               │
│ created_at    TIMESTAMPTZ                      │
│ updated_at    TIMESTAMPTZ                      │
├─────────────────────────────────────────────────┤
│ INDEXES:                                        │
│ - idx_locations_coordinates USING GIST          │
│   (coordinates)                                 │
│ - idx_locations_city (city)                     │
│ - idx_locations_country (country)               │
│ - idx_locations_place_id (place_id)             │
└─────────────────────────────────────────────────┘
```

**Subgraph Schema Contribution:**

```graphql
extend schema @link(url: "https://specs.apollo.dev/federation/v2.0", import: ["@key", "@shareable"])

type Location @key(fields: "id") {
  id: ID!
  name: String!
  address: String!
  city: String!
  country: String!
  postalCode: String
  latitude: Float!
  longitude: Float!
  placeId: String
  type: LocationType!
  capacity: Int
  distanceKm: Float            # computed: only when queried via nearbyLocations
  createdAt: DateTime!
  updatedAt: DateTime!
}

# Extend Event from Event subgraph to resolve location
extend type Event @key(fields: "id") {
  id: ID! @external
  locationId: ID! @external
  location: Location! @requires(fields: "locationId")
}

extend type Query {
  locations(
    city: String
    country: String
    type: LocationType
    first: Int = 20
    after: String
  ): LocationConnection!
  location(id: ID!): Location
  nearbyLocations(
    latitude: Float!
    longitude: Float!
    radiusKm: Float! = 10
    first: Int = 20
  ): [Location!]!
}

extend type Mutation {
  createLocation(input: CreateLocationInput!): Location!
  updateLocation(id: ID!, input: UpdateLocationInput!): Location!
}
```

**Key Implementation Details:**

- Uses PostGIS `ST_DWithin` for radius-based queries: `ST_DWithin(coordinates, ST_MakePoint(lng, lat)::geography, radius_meters)`
- `distanceKm` computed with `ST_Distance` when querying nearby locations
- `coordinates` stored as PostGIS `GEOMETRY(Point, 4326)` — latitude/longitude exposed as separate float fields in GraphQL
- Supports Google Places / Mapbox `placeId` for external reference
- `VIRTUAL` location type has no physical coordinates (online events)

---

### 4.5 Attendance Service

**Responsibility:** Registration management, capacity enforcement, waitlisting, and promotion logic.

| Aspect                     | Detail                                                                                                                                                          |
| -------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Port**             | 4004                                                                                                                                                            |
| **Database**         | PostgreSQL (`attendance_db`)                                                                                                                                  |
| **Publishes Events** | `attendance.registered`, `attendance.cancelled`, `attendance.confirmed`, `attendance.waitlisted`, `attendance.promoted`, `attendance.count.changed` |
| **Consumes Events**  | `event.cancelled` (to cancel all attendances), `payment.completed` (to confirm paid attendance)                                                             |

**Data Model:**

```
┌──────────────────────────────────────────────────┐
│ attendances                                      │
├──────────────────────────────────────────────────┤
│ id              UUID PRIMARY KEY                 │
│ event_id        UUID NOT NULL                    │
│ user_id         UUID NOT NULL                    │
│ status          ENUM(AttendanceStatus)            │
│                 DEFAULT 'REGISTERED'             │
│ paid_amount     DECIMAL(10,2)                    │
│ payment_status  ENUM(PaymentStatus)              │
│                 DEFAULT 'NA'                     │
│ waitlist_position INT                            │
│ registered_at   TIMESTAMPTZ                      │
│ confirmed_at    TIMESTAMPTZ                      │
│ cancelled_at    TIMESTAMPTZ                      │
│ created_at      TIMESTAMPTZ                      │
│ updated_at      TIMESTAMPTZ                      │
├──────────────────────────────────────────────────┤
│ UNIQUE CONSTRAINT: (event_id, user_id)           │
│ INDEXES:                                         │
│ - idx_attendance_event_id (event_id)             │
│ - idx_attendance_user_id (user_id)               │
│ - idx_attendance_status (status)                 │
│ - idx_attendance_event_status (event_id, status) │
└──────────────────────────────────────────────────┘
```

**Subgraph Schema Contribution:**

```graphql
extend schema @link(url: "https://specs.apollo.dev/federation/v2.0", import: ["@key", "@shareable", "@external"])

type Attendance @key(fields: "id") {
  id: ID!
  eventId: ID!
  event: Event!
  userId: ID!
  user: User!
  status: AttendanceStatus!
  paidAmount: Float
  paymentStatus: PaymentStatus!
  waitlistPosition: Int
  registeredAt: DateTime!
  confirmedAt: DateTime
  cancelledAt: DateTime
}

# Extend Event to add attendee data
extend type Event @key(fields: "id") {
  id: ID! @external
  attendees(
    status: AttendanceStatus
    first: Int = 20
    after: String
  ): AttendanceConnection!
}

# Extend User to add attending events
extend type User @key(fields: "id") {
  id: ID! @external
  attendingEvents(
    status: AttendanceStatus
    first: Int = 20
    after: String
  ): AttendanceConnection!
}

extend type Mutation {
  attendEvent(eventId: ID!): Attendance!
  cancelAttendance(eventId: ID!): Boolean!
  updateAttendanceStatus(
    eventId: ID!
    userId: ID!
    status: AttendanceStatus!
  ): Attendance!
}
```

**Business Rules — Capacity & Waitlist Algorithm:**

```
attendEvent(eventId, userId):
  1. Check if user already has an active attendance → error if exists
  2. Fetch event details (via gRPC or cached) to get maxAttendees
  3. BEGIN TRANSACTION with SELECT ... FOR UPDATE (row-level lock on event counter)
  4. Count active attendances for this event
  5. IF count < maxAttendees (or maxAttendees is null):
     → Create attendance with status = REGISTERED
     → Publish attendance.registered
     → Increment counter, publish attendance.count.changed
  6. ELSE:
     → Create attendance with status = WAITLISTED
     → Set waitlist_position = max(waitlist_position) + 1
     → Publish attendance.waitlisted
  7. COMMIT

cancelAttendance(eventId, userId):
  1. Set attendance status = CANCELLED, set cancelled_at
  2. Decrement counter, publish attendance.count.changed
  3. Publish attendance.cancelled
  4. IF there are WAITLISTED attendees:
     → Promote the one with lowest waitlist_position
     → Set status = REGISTERED, clear waitlist_position
     → Publish attendance.promoted
     → Increment counter, publish attendance.count.changed
```

---

### 4.6 Notification Service

**Responsibility:** Real-time delivery (GraphQL Subscriptions) and webhook dispatch to third-party servers.

| Aspect                     | Detail                                                                    |
| -------------------------- | ------------------------------------------------------------------------- |
| **Port**             | 4005                                                                      |
| **Database**         | PostgreSQL (`notifications_db`) for webhook configs + Redis for pub/sub |
| **Publishes Events** | `webhook.delivered`, `webhook.failed`                                 |
| **Consumes Events**  | ALL domain events from other services                                     |

**Data Model:**

```
┌──────────────────────────────────────────────────┐
│ webhooks                                         │
├──────────────────────────────────────────────────┤
│ id              UUID PRIMARY KEY                 │
│ user_id         UUID NOT NULL                    │
│ url             VARCHAR(2000) NOT NULL           │
│ secret          VARCHAR(255) NOT NULL            │
│ events          TEXT[] NOT NULL                   │
│ is_active       BOOLEAN DEFAULT true             │
│ failure_count   INT DEFAULT 0                    │
│ last_triggered  TIMESTAMPTZ                      │
│ created_at      TIMESTAMPTZ                      │
│ updated_at      TIMESTAMPTZ                      │
└──────────────────────────────────────────────────┘

┌──────────────────────────────────────────────────┐
│ webhook_deliveries                               │
├──────────────────────────────────────────────────┤
│ id              UUID PRIMARY KEY                 │
│ webhook_id      UUID FK → webhooks               │
│ event_type      VARCHAR(100)                     │
│ payload         JSONB                            │
│ response_status INT                              │
│ response_body   TEXT                             │
│ duration_ms     INT                              │
│ success         BOOLEAN                          │
│ attempt         INT DEFAULT 1                    │
│ created_at      TIMESTAMPTZ                      │
└──────────────────────────────────────────────────┘
```

**Subgraph Schema Contribution:**

```graphql
extend schema @link(url: "https://specs.apollo.dev/federation/v2.0", import: ["@key"])

type Webhook @key(fields: "id") {
  id: ID!
  url: String!
  events: [WebhookEventType!]!
  isActive: Boolean!
  failureCount: Int!
  lastTriggered: DateTime
  createdAt: DateTime!
}

type WebhookDelivery {
  id: ID!
  webhook: Webhook!
  eventType: String!
  responseStatus: Int
  success: Boolean!
  attempt: Int!
  durationMs: Int
  createdAt: DateTime!
}

extend type Query {
  myWebhooks: [Webhook!]!
  webhookDeliveries(webhookId: ID!, first: Int = 20, after: String): WebhookDeliveryConnection!
}

extend type Mutation {
  registerWebhook(url: String!, events: [WebhookEventType!]!, secret: String): Webhook!
  updateWebhook(id: ID!, url: String, events: [WebhookEventType!], isActive: Boolean): Webhook!
  deleteWebhook(id: ID!): Boolean!
  testWebhook(id: ID!): WebhookDelivery!
}

# ─── SUBSCRIPTIONS (Real-time via WebSocket) ───

extend type Subscription {
  # Event lifecycle
  eventUpdated(eventId: ID!): Event!
  eventCancelled(eventId: ID!): Event!
  eventConfirmed(eventId: ID!): Event!

  # Attendance real-time
  attendeeJoined(eventId: ID!): Attendance!
  attendeeLeft(eventId: ID!): Attendance!
  attendeeCountChanged(eventId: ID!): AttendeeCountPayload!
  waitlistPromoted(eventId: ID!): Attendance!

  # Discovery feeds
  newEventInCity(city: String!): Event!
  newPublicEvent: Event!
}

type AttendeeCountPayload {
  eventId: ID!
  currentAttendees: Int!
  spotsRemaining: Int
  isConfirmed: Boolean!
  isFull: Boolean!
}
```

**Real-time Flow:**

```
Domain Event (NATS)                    GraphQL Subscription (WebSocket)
─────────────────                      ────────────────────────────────

attendance.registered ──► Notification ──► Redis PUBLISH ──► attendeeJoined
                         Service                            attendeeCountChanged
                             │
                             ├──► Webhook dispatch (HTTP POST to registered URLs)
                             │    - HMAC-SHA256 signed payload
                             │    - Retry: 3 attempts with exponential backoff
                             │    - Circuit breaker: disable after 10 consecutive failures
                             │
                             └──► Future: push notifications, email, SMS
```

**Webhook Delivery Contract:**

```json
// POST https://third-party-app.com/webhooks/eventhub
// Headers:
//   Content-Type: application/json
//   X-EventHub-Signature: sha256=<HMAC-SHA256 of body using webhook secret>
//   X-EventHub-Event: attendance.registered
//   X-EventHub-Delivery: <delivery UUID>
//   X-EventHub-Timestamp: 2026-04-10T14:30:00Z

{
  "event": "attendance.registered",
  "timestamp": "2026-04-10T14:30:00.000Z",
  "data": {
    "eventId": "evt_abc123",
    "userId": "usr_xyz789",
    "attendanceId": "att_def456",
    "currentAttendees": 15,
    "minAttendees": 10,
    "maxAttendees": 50,
    "isConfirmed": true
  }
}
```

---

### 4.7 Payment Service

**Responsibility:** Handle cotisation (fixed fee) and PAF (participation aux frais / shared cost) payment flows.

| Aspect                     | Detail                                                                                                                                                       |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Port**             | 4006                                                                                                                                                         |
| **Database**         | PostgreSQL (`payments_db`)                                                                                                                                 |
| **Publishes Events** | `payment.initiated`, `payment.completed`, `payment.failed`, `payment.refunded`                                                                       |
| **Consumes Events**  | `attendance.registered` (to initiate payment if event is not free), `event.cancelled` (to trigger refunds), `attendance.cancelled` (to trigger refund) |

**Data Model:**

```
┌──────────────────────────────────────────────────┐
│ payments                                         │
├──────────────────────────────────────────────────┤
│ id                UUID PRIMARY KEY               │
│ attendance_id     UUID NOT NULL                  │
│ event_id          UUID NOT NULL                  │
│ user_id           UUID NOT NULL                  │
│ amount            DECIMAL(10,2) NOT NULL         │
│ currency          VARCHAR(3) NOT NULL            │
│ pricing_type      ENUM(PricingType) NOT NULL     │
│ status            ENUM(PaymentStatus) NOT NULL   │
│ payment_provider  VARCHAR(50)                    │
│ provider_ref      VARCHAR(255)                   │
│ refund_amount     DECIMAL(10,2)                  │
│ refund_reason     TEXT                           │
│ metadata          JSONB DEFAULT '{}'            │
│ paid_at           TIMESTAMPTZ                   │
│ refunded_at       TIMESTAMPTZ                   │
│ created_at        TIMESTAMPTZ                   │
│ updated_at        TIMESTAMPTZ                   │
└────���─────────────────────────────────────────────┘
```

**Subgraph Schema Contribution:**

```graphql
extend schema @link(url: "https://specs.apollo.dev/federation/v2.0", import: ["@key", "@external", "@requires"])

type Payment @key(fields: "id") {
  id: ID!
  attendanceId: ID!
  eventId: ID!
  userId: ID!
  amount: Float!
  currency: String!
  pricingType: PricingType!
  status: PaymentStatus!
  paymentProvider: String
  refundAmount: Float
  refundReason: String
  paidAt: DateTime
  refundedAt: DateTime
  createdAt: DateTime!
}

extend type Attendance @key(fields: "id") {
  id: ID! @external
  payment: Payment
}

extend type Query {
  myPayments(first: Int = 20, after: String): PaymentConnection!
  payment(id: ID!): Payment
}

extend type Mutation {
  initiatePayment(attendanceId: ID!, paymentProvider: String): Payment!
  confirmPayment(paymentId: ID!, providerRef: String!): Payment!
  requestRefund(paymentId: ID!, reason: String): Payment!
}
```

**Pricing Logic:**

```
┌─────────────────────────────────────────────────────────────────┐
│ Pricing Type │ Behavior                                        │
├──────────────┼─────────────────────────────────────────────────┤
│ FREE         │ No payment flow. Attendance confirmed            │
│              │ immediately.                                     │
├──────────────┼─────────────────────────────────────────────────┤
│ COTISATION   │ Fixed price set by organizer. Payment required   │
│              │ before attendance is confirmed. Full refund on   │
│              │ event cancellation. Partial/no refund on user    │
│              │ cancellation (configurable by organizer).        │
├──────────────┼─────────────────────────────────────────────────┤
│ PAF          │ Suggested contribution or total cost split       │
│              │ among attendees. Amount can be:                  │
│              │ - Fixed by organizer (e.g., "5€ per person")     │
│              │ - Dynamic split (total / currentAttendees)       │
│              │ - Voluntary (user chooses amount, min 0)         │
│              │ Recalculation event published when attendee      │
│              │ count changes (for dynamic split).               │
└──────────────┴─────────────────────────────────────────────────┘
```

---

## 5. Data Models

### Entity Relationship Diagram

```
┌──────────┐       ┌────────────┐       ┌────────────┐
│  User    │       │   Event    │       │  Location  │
│ (Auth)   │       │  (Event)   │       │ (Location) │
├──────────┤       ├────────────┤       ├────────────┤
│ id    ◄──┼───┐   │ id         │   ┌──►│ id         │
│ email    │   │   │ title      │   │   │ name       │
│ name     │   │   │ slug       │   │   │ address    │
│ role     │   │   │ type       │   │   │ city       │
│ ...      │   │   │ status     │   │   │ coordinates│
└──────────┘   │   │ organizer ─┼───┘   │ ...        │
               │   │ location ──┼───┘   └────────────┘
               │   │ ...        │
               │   └─────┬──────┘
               │         │
               │         │ 1:N
               │         ▼
               │   ┌────────────┐       ┌────────────┐
               │   │ Attendance │       │  Payment   │
               │   │(Attendance)│       │ (Payment)  │
               │   ├────────────┤       ├────────────┤
               └──►│ user_id    │       │ id         │
                   │ event_id   │◄──────│attendance_id│
                   │ status     │       │ amount     │
                   │ ...        │       │ status     │
                   └────────────┘       │ ...        │
                                        └────────────┘

  Each box represents a different database owned by its respective service.
  References across services are by ID only (no foreign key constraints across DBs).
```

### Enum Definitions (Shared)

```typescript
// shared/enums.ts — published as an internal npm package or proto definition

enum EventType {
  CONCERT = 'CONCERT',
  MEETUP = 'MEETUP',
  WORKSHOP = 'WORKSHOP',
  PARTY = 'PARTY',
  CONFERENCE = 'CONFERENCE',
  SPORT = 'SPORT',
  FESTIVAL = 'FESTIVAL',
  OTHER = 'OTHER',
}

enum EventStatus {
  DRAFT = 'DRAFT',
  PUBLISHED = 'PUBLISHED',
  CANCELLED = 'CANCELLED',
  COMPLETED = 'COMPLETED',
  POSTPONED = 'POSTPONED',
  CONFIRMED = 'CONFIRMED',
}

enum PricingType {
  FREE = 'FREE',
  COTISATION = 'COTISATION',
  PAF = 'PAF',
}

enum LocationType {
  INDOOR = 'INDOOR',
  OUTDOOR = 'OUTDOOR',
  VIRTUAL = 'VIRTUAL',
  HYBRID = 'HYBRID',
}

enum AttendanceStatus {
  REGISTERED = 'REGISTERED',
  CONFIRMED = 'CONFIRMED',
  WAITLISTED = 'WAITLISTED',
  CANCELLED = 'CANCELLED',
  ATTENDED = 'ATTENDED',
}

enum PaymentStatus {
  PENDING = 'PENDING',
  PAID = 'PAID',
  FAILED = 'FAILED',
  REFUNDED = 'REFUNDED',
  NA = 'NA',
}

enum UserRole {
  ADMIN = 'ADMIN',
  ORGANIZER = 'ORGANIZER',
  ATTENDEE = 'ATTENDEE',
  API_CONSUMER = 'API_CONSUMER',
}
```

---

## 6. GraphQL Schema

### 6.1 Federated Schema Design

Each microservice contributes a **subgraph** to the federated **supergraph**. The API Gateway (Apollo Router) composes them at runtime.

**Key Federation Concepts Used:**

| Concept                      | Usage                                                      |
| ---------------------------- | ---------------------------------------------------------- |
| `@key(fields: "id")`       | Declares an entity that can be referenced across subgraphs |
| `@external`                | Marks a field as owned by another subgraph                 |
| `@requires(fields: "...")` | Declares that a field needs external fields to resolve     |
| `@shareable`               | Allows multiple subgraphs to resolve the same field        |

**Supergraph Composition Result:**

From the third-party consumer's perspective, they see ONE unified schema. They don't know or care that `Event.location` is resolved by the Location Service and `Event.attendees` by the Attendance Service. The gateway handles all the orchestration.

```graphql
# What the consumer sees (unified):
type Event {
  id: ID!
  title: String!
  location: Location!        # resolved by Location Service
  organizer: User!           # resolved by Auth Service
  attendees: AttendanceConnection!  # resolved by Attendance Service
  payment: Payment           # resolved by Payment Service
  # ... all other fields
}
```

### 6.2 Queries

See individual service subgraph schemas above (Sections 4.2–4.7). The combined query surface is:

```graphql
type Query {
  # Auth
  me: User!
  myApiKeys: [ApiKey!]!

  # Events
  events(filter: EventFilterInput, sort: EventSortInput, first: Int, after: String): EventConnection!
  event(id: ID, slug: String): Event
  upcomingEvents(first: Int): [Event!]!

  # Locations
  locations(city: String, country: String, type: LocationType, first: Int, after: String): LocationConnection!
  location(id: ID!): Location
  nearbyLocations(latitude: Float!, longitude: Float!, radiusKm: Float!, first: Int): [Location!]!

  # Payments
  myPayments(first: Int, after: String): PaymentConnection!
  payment(id: ID!): Payment

  # Webhooks
  myWebhooks: [Webhook!]!
  webhookDeliveries(webhookId: ID!, first: Int, after: String): WebhookDeliveryConnection!
}
```

### 6.3 Mutations

```graphql
type Mutation {
  # Auth
  register(email: String!, password: String!, name: String!): AuthPayload!
  login(email: String!, password: String!): AuthPayload!
  refreshToken(refreshToken: String!): AuthPayload!
  logout(refreshToken: String!): Boolean!
  createApiKey(name: String!, scopes: [String!]!, expiresInDays: Int): ApiKeyWithSecret!
  revokeApiKey(id: ID!): Boolean!

  # Events
  createEvent(input: CreateEventInput!): Event!
  updateEvent(id: ID!, input: UpdateEventInput!): Event!
  deleteEvent(id: ID!): Boolean!
  publishEvent(id: ID!): Event!
  cancelEvent(id: ID!, reason: String): Event!

  # Attendance
  attendEvent(eventId: ID!): Attendance!
  cancelAttendance(eventId: ID!): Boolean!
  updateAttendanceStatus(eventId: ID!, userId: ID!, status: AttendanceStatus!): Attendance!

  # Locations
  createLocation(input: CreateLocationInput!): Location!
  updateLocation(id: ID!, input: UpdateLocationInput!): Location!

  # Payments
  initiatePayment(attendanceId: ID!, paymentProvider: String): Payment!
  confirmPayment(paymentId: ID!, providerRef: String!): Payment!
  requestRefund(paymentId: ID!, reason: String): Payment!

  # Webhooks
  registerWebhook(url: String!, events: [WebhookEventType!]!, secret: String): Webhook!
  updateWebhook(id: ID!, url: String, events: [WebhookEventType!], isActive: Boolean): Webhook!
  deleteWebhook(id: ID!): Boolean!
  testWebhook(id: ID!): WebhookDelivery!
}
```

### 6.4 Subscriptions (Real-time)

```graphql
type Subscription {
  # Event lifecycle
  eventUpdated(eventId: ID!): Event!
  eventCancelled(eventId: ID!): Event!
  eventConfirmed(eventId: ID!): Event!

  # Attendance
  attendeeJoined(eventId: ID!): Attendance!
  attendeeLeft(eventId: ID!): Attendance!
  attendeeCountChanged(eventId: ID!): AttendeeCountPayload!
  waitlistPromoted(eventId: ID!): Attendance!

  # Discovery
  newEventInCity(city: String!): Event!
  newPublicEvent: Event!
}
```

---

## 7. Real-time Architecture

### Subscription Flow (Detailed)

```
Third-Party App                    API Gateway              Notification Service           NATS             Other Services
─────────────                      ───────────              ────────────────────           ────             ──────────────
      │                                 │                           │                       │                     │
      │ ── WSS handshake ──────────►    │                           │                       │                     │
      │ ◄── connection_ack ─────────    │                           │                       │                     │
      │                                 │                           │                       │                     │
      │ ── subscribe ──────────────►    │                           │                       │                     │
      │    { attendeeCountChanged       │ ── forward sub ─────►    │                       │                     │
      │      (eventId: "abc") }         │                           │ ── SUBSCRIBE ───────► │                     │
      │                                 │                           │    "event.abc.*"      │                     │
      │                                 │                           │                       │                     │
      │                                 │                           │                       │ ◄── PUBLISH ────── │
      │                                 │                           │                       │  attendance.count   │ (Attendance
      │                                 │                           │ ◄── message ──────── │  .changed           │  Service)
      │                                 │ ◄── push ───────────────  │                       │                     │
      │ ◄── next ──────────────────     │  { currentAttendees: 16   │                       │                     │
      │    { currentAttendees: 16,      │    spotsRemaining: 34     │                       │                     │
      │      spotsRemaining: 34,        │    isConfirmed: true }    │                       │                     │
      │      isConfirmed: true }        │                           │                       │                     │
```

### WebSocket Protocol

- Protocol: `graphql-ws` (not the legacy `subscriptions-transport-ws`)
- Transport: WSS (TLS required in production)
- Authentication: Connection init payload includes JWT or API key
- Heartbeat: Ping/pong every 30 seconds
- Reconnection: Client should implement exponential backoff (recommended: 1s, 2s, 4s, 8s, max 30s)

### Scaling Subscriptions Horizontally

```
                    ┌─── NestJS Instance 1 ◄──── Client A (subscribed to event "abc")
                    │
Redis Pub/Sub ──────┼─── NestJS Instance 2 ◄──── Client B (subscribed to event "abc")
                    │
                    └─── NestJS Instance 3 ◄──── Client C (subscribed to event "xyz")

When Attendance Service publishes attendance.count.changed for event "abc":
  → NATS delivers to Notification Service
  → Notification Service publishes to Redis channel "sub:event:abc"
  → All NestJS instances subscribed to that Redis channel receive it
  → Instance 1 pushes to Client A, Instance 2 pushes to Client B
  → Instance 3 ignores (Client C is on a different event)
```

---

## 8. Inter-Service Communication

### Synchronous (gRPC)

Used for request-response calls where the caller needs an immediate answer.

| Call                | From               | To               | Purpose                            |
| ------------------- | ------------------ | ---------------- | ---------------------------------- |
| `VerifyToken`     | API Gateway        | Auth Service     | Validate JWT on every request      |
| `VerifyApiKey`    | API Gateway        | Auth Service     | Validate API key on every request  |
| `GetUser`         | Event Service      | Auth Service     | Resolve organizer details          |
| `GetLocation`     | Event Service      | Location Service | Resolve location for geo-filter    |
| `GetEventDetails` | Attendance Service | Event Service    | Check capacity before registration |

**Proto definitions:** Each service publishes its `.proto` files in a shared `protos/` directory at the monorepo root.

### Asynchronous (NATS JetStream)

Used for domain events where the publisher doesn't need to wait for consumers.

| Event                        | Publisher          | Consumers                                                 | Purpose                                          |
| ---------------------------- | ------------------ | --------------------------------------------------------- | ------------------------------------------------ |
| `event.created`            | Event Service      | Notification Service                                      | Notify subscribers, trigger webhooks             |
| `event.published`          | Event Service      | Notification Service                                      | New event available — feed updates              |
| `event.cancelled`          | Event Service      | Attendance Service, Payment Service, Notification Service | Cancel attendances, trigger refunds, notify      |
| `event.confirmed`          | Event Service      | Notification Service                                      | Min attendees reached — notify everyone         |
| `attendance.registered`    | Attendance Service | Payment Service, Notification Service                     | Initiate payment (if not free), real-time update |
| `attendance.cancelled`     | Attendance Service | Payment Service, Notification Service                     | Trigger refund, real-time update                 |
| `attendance.count.changed` | Attendance Service | Event Service, Notification Service                       | Update denormalized counter, push to subscribers |
| `attendance.promoted`      | Attendance Service | Notification Service                                      | Notify promoted user                             |
| `payment.completed`        | Payment Service    | Attendance Service                                        | Confirm attendance after payment                 |
| `payment.refunded`         | Payment Service    | Notification Service                                      | Notify user of refund                            |

### Message Format (NATS)

```json
{
  "id": "msg_uuid",
  "type": "attendance.count.changed",
  "source": "attendance-service",
  "timestamp": "2026-04-10T14:30:00.000Z",
  "correlationId": "req_uuid",
  "data": {
    "eventId": "evt_abc123",
    "currentAttendees": 16,
    "previousAttendees": 15,
    "delta": 1
  }
}
```

### NATS Subjects & Streams

```
# Stream: EVENTS
subjects: ["event.>"]
retention: limits
max_age: 7d
storage: file

# Stream: ATTENDANCE
subjects: ["attendance.>"]
retention: limits
max_age: 7d
storage: file

# Stream: PAYMENTS
subjects: ["payment.>"]
retention: limits
max_age: 30d
storage: file

# Consumer groups (durable, per service):
# attendance-service → consumes from EVENTS stream (event.cancelled)
# payment-service → consumes from EVENTS stream (event.cancelled) + ATTENDANCE stream (attendance.*)
# notification-service → consumes from ALL streams
# event-service → consumes from ATTENDANCE stream (attendance.count.changed)
```

---

## 9. Authentication & Authorization

### Authentication Flow

```
┌─────────────────────────────────────────────��────────────────────────┐
│                        Authentication Matrix                         │
├──────────────────┬───────────────────────────────────────────────────┤
│ Consumer Type    │ Auth Method                                       │
├──────────────────┼───────────────────────────────────────────────────┤
│ End User         │ JWT (Bearer token in Authorization header)        │
│ (via 3rd-party   │ - Login → receive access + refresh tokens        │
│  app)            │ - Access token: 15 min, RS256 signed             │
│                  │ - Refresh token: 7 days, rotated on use          │
├──────────────────┼───────────────────────────────────────────────────┤
│ Third-Party App  │ API Key (X-API-Key header)                        │
│ (server-to-      │ - Generated via createApiKey mutation             │
│  server)         │ - Scoped permissions                              │
│                  │ - Rate limited per key                            │
├──────────────────┼───────────────────────────────────────────────────┤
│ WebSocket        │ JWT or API Key in connection_init payload         │
│ (subscriptions)  │ { "type": "connection_init",                      │
│                  │   "payload": { "authorization": "Bearer ..." } }  │
├──────────────────┼───────────────────────────────────────────────────┤
│ Inter-service    │ Mutual TLS + service tokens                       │
│ (gRPC)           │ - Each service has a signed identity              │
│                  │ - Verified at gRPC interceptor level              │
└──────────────────┴───────────────────────────────────────────────────┘
```

### Authorization (Role-Based + Scope-Based)

```
┌────────────────────────────────────────────────────────────────────────┐
│ Operation                    │ ADMIN │ ORGANIZER │ ATTENDEE │ API_KEY │
├──────────────────────────────┼───────┼───────────┼──────────┼─────────┤
│ Create event                 │  ✅   │    ✅     │    ❌    │ events:write │
│ Update own event             │  ✅   │    ✅     │    ❌    │ events:write │
│ Update any event             │  ✅   │    ❌     │    ❌    │    ❌    │
│ Delete own event             │  ✅   │    ✅     │    ❌    │ events:write │
│ Read public events           │  ✅   │    ✅     │    ✅    │ events:read  │
│ Attend event                 │  ✅   │    ✅     │    ✅    │ attendance:write │
│ Cancel own attendance        │  ✅   │    ✅     │    ✅    │ attendance:write │
│ Update others' attendance    │  ✅   │    ✅*    │    ❌    │    ❌    │
│ Manage webhooks              │  ✅   │    ✅     │    ❌    │ webhooks:manage │
│ Manage API keys              │  ✅   │    ✅     │    ❌    │    ❌    │
├──────────────────────────────┴───────┴───────────┴──────────┴─────────┤
│ * Organizers can only manage attendance for their own events          │
└───────────────────────────────────────────────────────────────────────┘
```

---

## 10. Business Logic & Rules

### Event Confirmation Logic

```
ON attendance.count.changed:
  IF event.status == 'PUBLISHED' AND currentAttendees >= minAttendees:
    → Transition event.status to 'CONFIRMED'
    → Publish event.confirmed
    → Notify all attendees: "Event is confirmed! 🎉"

ON attendance.count.changed (decrease):
  IF event.status == 'CONFIRMED' AND currentAttendees < minAttendees:
    → Transition event.status back to 'PUBLISHED'
    → Notify organizer: "Event dropped below minimum attendees ⚠️"
```

### Waitlist Promotion Logic

```
ON attendance.cancelled:
  IF event has WAITLISTED attendees:
    → SELECT attendee with lowest waitlist_position
    → Update status: WAITLISTED → REGISTERED
    → Clear waitlist_position
    → Reindex remaining waitlist positions
    → Publish attendance.promoted
    → IF event is not FREE:
        → Publish payment.required for promoted attendee
```

### Recurring Event Expansion

```
# Recurrence stored as RRULE-compatible JSON:
{
  "frequency": "WEEKLY",
  "interval": 1,
  "byDay": ["MO", "WE", "FR"],
  "until": "2026-12-31T23:59:59Z",
  "exceptions": ["2026-06-15T00:00:00Z"]  // skip specific dates
}

# Query to expand occurrences:
query {
  event(id: "recurring-event-id") {
    title
    recurrence
    occurrences(from: "2026-05-01", to: "2026-05-31") {
      date
      status  # individual occurrence can be cancelled
    }
  }
}
```

### Pricing Recalculation (PAF Dynamic Split)

```
ON attendance.count.changed WHERE event.pricingType == 'PAF' AND pafMode == 'DYNAMIC_SPLIT':
  newAmountPerPerson = event.totalCost / currentAttendees
  → Publish payment.amount.recalculated
  → Notify all attendees: "Your share is now €{newAmountPerPerson}"
```

---

## 11. Third-Party Integration Contract

### Getting Started (for 3rd-party developers)

```bash
# 1. Register an account
mutation {
  register(email: "dev@myapp.com", password: "...", name: "Dev") {
    accessToken
    user { id }
  }
}

# 2. Create an API key with desired scopes
mutation {
  createApiKey(
    name: "MyApp Production"
    scopes: ["events:read", "events:write", "attendance:read", "attendance:write"]
    expiresInDays: 365
  ) {
    apiKey { id prefix scopes }
    secret  # ⚠️ Store this! Only shown once.
  }
}

# 3. Use the API key in requests
# Header: X-API-Key: ehk_a3f8b2c1...
```

### Example: Complete Event Lifecycle

```graphql
# Step 1: Create a location
mutation {
  createLocation(input: {
    name: "Le Petit Palais"
    address: "Avenue Winston Churchill"
    city: "Paris"
    country: "FR"
    postalCode: "75008"
    latitude: 48.8661
    longitude: 2.3140
    type: INDOOR
    capacity: 200
  }) {
    id
  }
}

# Step 2: Create an event
mutation {
  createEvent(input: {
    title: "Yoga au Parc"
    description: "Outdoor yoga session for all levels"
    type: MEETUP
    startDate: "2026-05-15T09:00:00Z"
    endDate: "2026-05-15T11:00:00Z"
    locationId: "loc_xyz"
    minAttendees: 5
    maxAttendees: 30
    pricingType: PAF
    price: 3.50
    currency: "EUR"
    tags: ["yoga", "outdoor", "wellness"]
    isPublic: true
  }) {
    id
    slug
    status  # → DRAFT
  }
}

# Step 3: Publish the event
mutation {
  publishEvent(id: "evt_abc") {
    status  # → PUBLISHED
  }
}

# Step 4: Someone attends
mutation {
  attendEvent(eventId: "evt_abc") {
    status           # → REGISTERED
    paymentStatus    # → PENDING (because PAF)
    waitlistPosition # → null (not waitlisted)
  }
}

# Step 5: Subscribe to real-time updates
subscription {
  attendeeCountChanged(eventId: "evt_abc") {
    currentAttendees
    spotsRemaining
    isConfirmed
    isFull
  }
}

# Step 6: Search events near a location
query {
  events(
    filter: {
      nearLocation: { latitude: 48.8566, longitude: 2.3522, radiusKm: 5 }
      pricingType: [FREE, PAF]
      type: [MEETUP, WORKSHOP]
      startDateFrom: "2026-05-01T00:00:00Z"
    }
    sort: { field: START_DATE, direction: ASC }
    first: 20
  ) {
    edges {
      node {
        title
        startDate
        pricingType
        price
        currentAttendees
        spotsRemaining
        location {
          name
          city
          distanceKm
        }
      }
    }
    pageInfo { hasNextPage endCursor }
    totalCount
  }
}
```

### Rate Limits

| Tier       | Queries/min | Mutations/min | Subscriptions  |
| ---------- | ----------- | ------------- | -------------- |
| Free       | 60          | 20            | 5 concurrent   |
| Pro        | 600         | 200           | 50 concurrent  |
| Enterprise | 6000        | 2000          | 500 concurrent |

### Error Format

```json
{
  "errors": [
    {
      "message": "Event is already at full capacity",
      "extensions": {
        "code": "EVENT_FULL",
        "statusCode": 409,
        "eventId": "evt_abc123",
        "currentAttendees": 30,
        "maxAttendees": 30,
        "suggestion": "Use attendEvent to join the waitlist automatically"
      }
    }
  ]
}
```

### Error Codes

| Code                          | HTTP Equiv | Description                                  |
| ----------------------------- | ---------- | -------------------------------------------- |
| `UNAUTHENTICATED`           | 401        | Missing or invalid token/API key             |
| `FORBIDDEN`                 | 403        | Insufficient permissions or scopes           |
| `NOT_FOUND`                 | 404        | Resource does not exist                      |
| `VALIDATION_ERROR`          | 400        | Input validation failed                      |
| `EVENT_FULL`                | 409        | Event at max capacity (user auto-waitlisted) |
| `ALREADY_ATTENDING`         | 409        | User already registered for this event       |
| `EVENT_NOT_PUBLISHED`       | 422        | Cannot attend a draft/cancelled event        |
| `INVALID_STATUS_TRANSITION` | 422        | Invalid event status change                  |
| `RATE_LIMITED`              | 429        | Too many requests                            |
| `PAYMENT_REQUIRED`          | 402        | Payment needed to confirm attendance         |
| `INTERNAL_ERROR`            | 500        | Unexpected server error                      |

---

## 12. Infrastructure & DevOps

### Docker Compose (Local Development)

```yaml
# docker-compose.yml
version: '3.9'

services:
  # ─── Databases ───
  postgres-auth:
    image: postgres:16-alpine
    environment:
      POSTGRES_DB: auth_db
      POSTGRES_USER: auth_user
      POSTGRES_PASSWORD: ${AUTH_DB_PASSWORD}
    ports: ["5432:5432"]
    volumes: [auth-data:/var/lib/postgresql/data]

  postgres-events:
    image: postgres:16-alpine
    environment:
      POSTGRES_DB: events_db
      POSTGRES_USER: events_user
      POSTGRES_PASSWORD: ${EVENTS_DB_PASSWORD}
    ports: ["5433:5432"]
    volumes: [events-data:/var/lib/postgresql/data]

  postgres-locations:
    image: postgis/postgis:16-3.4-alpine
    environment:
      POSTGRES_DB: locations_db
      POSTGRES_USER: locations_user
      POSTGRES_PASSWORD: ${LOCATIONS_DB_PASSWORD}
    ports: ["5434:5432"]
    volumes: [locations-data:/var/lib/postgresql/data]

  postgres-attendance:
    image: postgres:16-alpine
    environment:
      POSTGRES_DB: attendance_db
      POSTGRES_USER: attendance_user
      POSTGRES_PASSWORD: ${ATTENDANCE_DB_PASSWORD}
    ports: ["5435:5432"]
    volumes: [attendance-data:/var/lib/postgresql/data]

  postgres-notifications:
    image: postgres:16-alpine
    environment:
      POSTGRES_DB: notifications_db
      POSTGRES_USER: notifications_user
      POSTGRES_PASSWORD: ${NOTIFICATIONS_DB_PASSWORD}
    ports: ["5436:5432"]
    volumes: [notifications-data:/var/lib/postgresql/data]

  postgres-payments:
    image: postgres:16-alpine
    environment:
      POSTGRES_DB: payments_db
      POSTGRES_USER: payments_user
      POSTGRES_PASSWORD: ${PAYMENTS_DB_PASSWORD}
    ports: ["5437:5432"]
    volumes: [payments-data:/var/lib/postgresql/data]

  # ─── Infrastructure ───
  redis:
    image: redis:7-alpine
    ports: ["6379:6379"]
    command: redis-server --appendonly yes
    volumes: [redis-data:/data]

  nats:
    image: nats:2.10-alpine
    ports:
      - "4222:4222"   # client
      - "8222:8222"   # monitoring
    command: --jetstream --store_dir /data
    volumes: [nats-data:/data]

  # ─── Services ───
  api-gateway:
    build: ./services/api-gateway
    ports: ["4000:4000"]
    depends_on: [redis, auth-service, event-service, location-service, attendance-service, notification-service, payment-service]
    environment:
      NODE_ENV: development
      REDIS_URL: redis://redis:6379
      AUTH_GRPC_URL: auth-service:50051

  auth-service:
    build: ./services/auth-service
    ports: ["4001:4001", "50051:50051"]
    depends_on: [postgres-auth, nats]
    environment:
      DATABASE_URL: postgresql://auth_user:${AUTH_DB_PASSWORD}@postgres-auth:5432/auth_db
      NATS_URL: nats://nats:4222
      JWT_PRIVATE_KEY_PATH: /run/secrets/jwt_private_key
      JWT_PUBLIC_KEY_PATH: /run/secrets/jwt_public_key

  event-service:
    build: ./services/event-service
    ports: ["4002:4002"]
    depends_on: [postgres-events, nats, redis]
    environment:
      DATABASE_URL: postgresql://events_user:${EVENTS_DB_PASSWORD}@postgres-events:5432/events_db
      NATS_URL: nats://nats:4222
      REDIS_URL: redis://redis:6379

  location-service:
    build: ./services/location-service
    ports: ["4003:4003"]
    depends_on: [postgres-locations, nats]
    environment:
      DATABASE_URL: postgresql://locations_user:${LOCATIONS_DB_PASSWORD}@postgres-locations:5432/locations_db
      NATS_URL: nats://nats:4222

  attendance-service:
    build: ./services/attendance-service
    ports: ["4004:4004"]
    depends_on: [postgres-attendance, nats, redis]
    environment:
      DATABASE_URL: postgresql://attendance_user:${ATTENDANCE_DB_PASSWORD}@postgres-attendance:5432/attendance_db
      NATS_URL: nats://nats:4222
      REDIS_URL: redis://redis:6379

  notification-service:
    build: ./services/notification-service
    ports: ["4005:4005"]
    depends_on: [postgres-notifications, nats, redis]
    environment:
      DATABASE_URL: postgresql://notifications_user:${NOTIFICATIONS_DB_PASSWORD}@postgres-notifications:5432/notifications_db
      NATS_URL: nats://nats:4222
      REDIS_URL: redis://redis:6379

  payment-service:
    build: ./services/payment-service
    ports: ["4006:4006"]
    depends_on: [postgres-payments, nats]
    environment:
      DATABASE_URL: postgresql://payments_user:${PAYMENTS_DB_PASSWORD}@postgres-payments:5432/payments_db
      NATS_URL: nats://nats:4222

volumes:
  auth-data:
  events-data:
  locations-data:
  attendance-data:
  notifications-data:
  payments-data:
  redis-data:
  nats-data:
```

### CI/CD Pipeline (GitHub Actions)

```yaml
# .github/workflows/ci.yml
name: CI/CD Pipeline

on:
  push:
    branches: [main, develop]
  pull_request:
    branches: [main]

jobs:
  lint:
    runs-on: ubuntu-latest
    strategy:
      matrix:
        service: [auth-service, event-service, location-service, attendance-service, notification-service, payment-service, api-gateway]
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: '20' }
      - run: cd services/${{ matrix.service }} && npm ci
      - run: cd services/${{ matrix.service }} && npm run lint
      - run: cd services/${{ matrix.service }} && npm run type-check

  test:
    needs: lint
    runs-on: ubuntu-latest
    strategy:
      matrix:
        service: [auth-service, event-service, location-service, attendance-service, notification-service, payment-service]
    services:
      postgres:
        image: postgis/postgis:16-3.4-alpine
        env:
          POSTGRES_DB: test_db
          POSTGRES_USER: test_user
          POSTGRES_PASSWORD: test_pass
        ports: ["5432:5432"]
      redis:
        image: redis:7-alpine
        ports: ["6379:6379"]
      nats:
        image: nats:2.10-alpine
        ports: ["4222:4222"]
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: '20' }
      - run: cd services/${{ matrix.service }} && npm ci
      - run: cd services/${{ matrix.service }} && npm run test
      - run: cd services/${{ matrix.service }} && npm run test:e2e

  build:
    needs: test
    runs-on: ubuntu-latest
    strategy:
      matrix:
        service: [auth-service, event-service, location-service, attendance-service, notification-service, payment-service, api-gateway]
    steps:
      - uses: actions/checkout@v4
      - uses: docker/setup-buildx-action@v3
      - uses: docker/build-push-action@v5
        with:
          context: ./services/${{ matrix.service }}
          push: ${{ github.ref == 'refs/heads/main' }}
          tags: ghcr.io/${{ github.repository }}/${{ matrix.service }}:${{ github.sha }}

  deploy:
    needs: build
    if: github.ref == 'refs/heads/main'
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - run: echo "Deploy to Kubernetes / Cloud Run / ECS"
      # kubectl set image deployment/...
```

### Health Checks

Each service exposes:

```
GET /health          → { "status": "ok", "uptime": 12345, "version": "1.2.0" }
GET /health/ready    → { "status": "ok", "database": "connected", "nats": "connected", "redis": "connected" }
GET /health/live     → { "status": "ok" }
```

### Monitoring & Observability

| Tool                    | Purpose                                                                                   |
| ----------------------- | ----------------------------------------------------------------------------------------- |
| **Prometheus**    | Metrics collection (request count, latency histograms, error rates, active subscriptions) |
| **Grafana**       | Dashboards and alerting                                                                   |
| **OpenTelemetry** | Distributed tracing across all services                                                   |
| **Pino**          | Structured JSON logging with correlation IDs                                              |
| **Sentry**        | Error tracking and alerting                                                               |

---

## 13. Project Structure

```
eventhub/
├── README.md
├── PRODUCT_SPECIFICATION.md          # ← This document
├── docker-compose.yml
├── docker-compose.prod.yml
├── .github/
│   └── workflows/
│       ├── ci.yml
│       └── deploy.yml
├── protos/                            # Shared gRPC proto definitions
│   ├── auth.proto
│   ├── event.proto
│   └── location.proto
├── packages/                          # Shared code (monorepo)
│   ├── shared-types/                  # Enums, interfaces, DTOs
│   │   ├── src/
│   │   │   ├── enums.ts
│   │   │   ├── events.ts             # Domain event interfaces
│   │   │   └── index.ts
│   │   ├── package.json
│   │   └── tsconfig.json
│   └── shared-utils/                  # Common utilities
│       ├── src/
│       │   ├── pagination.ts
│       │   ├── slug.ts
│       │   ├── crypto.ts
│       │   └── index.ts
│       ├── package.json
│       └── tsconfig.json
├── services/
│   ├── api-gateway/
│   │   ├── src/
│   │   │   ├── main.ts
│   │   │   ├── app.module.ts
│   │   │   ├── gateway.config.ts
│   │   │   ├── auth/
│   │   │   │   ├── auth.guard.ts
│   │   │   │   └── api-key.guard.ts
│   │   │   ├── rate-limiting/
│   │   │   │   ├── rate-limiter.service.ts
│   │   │   │   └── rate-limiter.guard.ts
│   │   │   └── complexity/
│   │   │       └── complexity.plugin.ts
│   │   ├── Dockerfile
│   │   ├── package.json
│   │   └── tsconfig.json
│   │
│   ├── auth-service/
│   │   ├── src/
│   │   │   ├── main.ts
│   │   │   ├── app.module.ts
│   │   │   ├── auth/
│   │   │   │   ├── auth.module.ts
│   │   │   │   ├── auth.resolver.ts
│   │   │   │   ├── auth.service.ts
│   │   │   │   ├── strategies/
│   │   │   │   │   ├── jwt.strategy.ts
│   │   │   │   │   └── api-key.strategy.ts
│   │   │   │   └── dto/
│   │   │   │       ├── register.input.ts
│   │   │   │       └── login.input.ts
│   │   │   ├── users/
│   │   │   │   ├── users.module.ts
│   │   │   │   ├── users.resolver.ts
│   │   │   │   ├── users.service.ts
│   │   │   │   └── models/
│   │   │   │       └── user.model.ts
│   │   │   ├── api-keys/
│   │   │   │   ├── api-keys.module.ts
│   │   │   │   ├── api-keys.resolver.ts
│   │   │   │   └── api-keys.service.ts
│   │   │   └── grpc/
│   │   │       ├── grpc.module.ts
│   │   │       └── grpc.controller.ts
│   │   ├── prisma/
│   │   │   ├── schema.prisma
│   │   │   └── migrations/
│   │   ├── test/
│   │   ├── Dockerfile
│   │   ├── package.json
│   │   └── tsconfig.json
│   │
│   ├── event-service/
│   │   ├── src/
│   │   │   ├── main.ts
│   │   │   ├── app.module.ts
│   │   │   ├── events/
│   │   │   │   ├── events.module.ts
│   │   │   │   ├── events.resolver.ts
│   │   │   │   ├── events.service.ts
│   │   │   │   ├── events.consumer.ts     # NATS consumer
│   │   │   │   ├── events.publisher.ts    # NATS publisher
│   │   │   │   ├── dto/
│   │   │   │   │   ├── create-event.input.ts
│   │   │   │   │   ├── update-event.input.ts
│   │   │   │   │   ├── event-filter.input.ts
│   │   │   │   │   └── event-sort.input.ts
│   │   │   │   └── models/
│   │   │   │       ├── event.model.ts
│   │   │   │       └── event-connection.model.ts
│   │   │   └── recurrence/
│   │   │       ├── recurrence.service.ts
│   │   │       └── rrule.parser.ts
│   │   ├── prisma/
│   │   │   ├── schema.prisma
│   │   │   └── migrations/
│   │   ├── test/
│   │   ├── Dockerfile
│   │   ├── package.json
│   │   └── tsconfig.json
│   │
│   ├── location-service/
│   │   ├── src/
│   │   │   ├── main.ts
│   │   │   ├── app.module.ts
│   │   │   ├── locations/
│   │   │   │   ├── locations.module.ts
│   │   │   │   ├── locations.resolver.ts
│   │   │   │   ├── locations.service.ts
│   │   │   │   ├── geo.service.ts         # PostGIS queries
│   │   │   │   ├── dto/
│   │   │   │   └── models/
│   │   │   └── prisma/
│   │   ├── test/
│   │   ├── Dockerfile
│   │   ├── package.json
│   │   └── tsconfig.json
│   │
│   ├── attendance-service/
│   │   ├── src/
│   │   │   ├── main.ts
│   │   │   ├── app.module.ts
│   │   │   ├── attendance/
│   │   │   │   ├── attendance.module.ts
│   │   │   │   ├── attendance.resolver.ts
│   │   │   │   ├── attendance.service.ts
│   │   │   │   ├── waitlist.service.ts    # Waitlist promotion logic
│   │   │   │   ├── attendance.consumer.ts
│   │   │   │   ├── attendance.publisher.ts
│   │   │   │   ├── dto/
│   │   │   │   └── models/
│   │   │   └── prisma/
│   │   ├── test/
│   │   ├── Dockerfile
│   │   ├── package.json
│   │   └── tsconfig.json
│   │
│   ├── notification-service/
│   │   ├── src/
│   │   │   ├── main.ts
│   │   │   ├── app.module.ts
│   │   │   ├── subscriptions/
│   │   │   │   ├── subscriptions.module.ts
│   │   │   │   ├── subscriptions.resolver.ts  # GraphQL subscriptions
│   │   │   │   └── pubsub.provider.ts         # Redis-backed PubSub
│   │   │   ├── webhooks/
│   │   │   │   ├── webhooks.module.ts
│   │   │   │   ├── webhooks.resolver.ts
│   │   │   │   ├── webhooks.service.ts
│   │   │   │   ├── webhook-dispatcher.ts      # HTTP delivery + retry
│   │   │   │   └── webhook-signer.ts          # HMAC signing
│   │   │   └── consumers/
│   │   │       └── domain-event.consumer.ts   # Listens to all NATS events
│   │   ├── prisma/
│   │   ├── test/
│   │   ├── Dockerfile
│   │   ├── package.json
│   │   └── tsconfig.json
│   │
│   └── payment-service/
│       ├── src/
│       │   ├── main.ts
│       │   ├── app.module.ts
│       │   ├── payments/
│       │   │   ├── payments.module.ts
│       │   │   ├── payments.resolver.ts
│       │   │   ├── payments.service.ts
│       │   │   ├── pricing.calculator.ts      # PAF split logic
│       │   │   ├── payments.consumer.ts
│       │   │   ├── payments.publisher.ts
│       │   │   ├── dto/
│       │   │   └── models/
│       │   └── prisma/
│       ├── test/
│       ├── Dockerfile
│       ├── package.json
│       └── tsconfig.json
│
├── scripts/
│   ├── setup.sh                       # One-command local setup
│   ├── seed.sh                        # Seed all databases with test data
│   └── generate-protos.sh             # Generate TypeScript from .proto files
│
├── package.json                       # Root workspace config
├── turbo.json                         # Turborepo for monorepo orchestration
├── tsconfig.base.json
├── .env.example
└── .gitignore
```

---

## 14. Error Handling Strategy

### Service-Level Error Handling

```typescript
// Each service implements a consistent error model

// Custom GraphQL errors with extensions
throw new GraphQLError('Event is at full capacity', {
  extensions: {
    code: 'EVENT_FULL',
    statusCode: 409,
    eventId: event.id,
    currentAttendees: event.currentAttendees,
    maxAttendees: event.maxAttendees,
    suggestion: 'User has been automatically added to the waitlist',
  },
});

// Global exception filter catches unhandled errors
// and transforms them into consistent GraphQL error format
```

### Inter-Service Error Propagation

```
Client → Gateway → Event Service → Attendance Service (gRPC call fails)
                                    ↓
                           gRPC error caught
                                    ↓
                           Translated to GraphQL error
                                    ↓
                           Propagated to Gateway
                                    ↓
                           Returned to Client with proper error code
```

### Retry & Circuit Breaker Policy

| Component        | Retry                                                | Circuit Breaker                                   |
| ---------------- | ---------------------------------------------------- | ------------------------------------------------- |
| gRPC calls       | 3 retries, exponential backoff (100ms, 200ms, 400ms) | Open after 5 failures in 30s, half-open after 60s |
| NATS publish     | At-least-once delivery (JetStream acknowledgment)    | N/A (NATS handles reconnection)                   |
| Webhook delivery | 3 retries (1s, 30s, 300s delays)                     | Disable webhook after 10 consecutive failures     |
| Database queries | 2 retries for connection errors only                 | Connection pool handles reconnection              |

---

## 15. Testing Strategy

### Test Pyramid

```
          ┌─────────┐
          │  E2E    │  ← Few: Full API tests through Gateway
          │  Tests  │     (docker-compose up → run test suite)
         ┌┴─────────┴┐
         │Integration │  ← Moderate: Service + DB + NATS
         │   Tests    │    (real PostgreSQL, real Redis, real NATS)
        ┌┴────────────┴┐
        │  Unit Tests   │  ← Many: Business logic, pure functions
        │               │    (mocked dependencies)
        └───────────────┘
```

### Test Coverage Targets

| Layer       | Target         | Focus                                                                                                       |
| ----------- | -------------- | ----------------------------------------------------------------------------------------------------------- |
| Unit        | 80%+           | Business logic: pricing calculation, waitlist promotion, status transitions, slug generation, RRULE parsing |
| Integration | 70%+           | Resolver → Service → DB flow, NATS publish/consume, gRPC client/server                                    |
| E2E         | Critical paths | Full event lifecycle, attendance + waitlist flow, payment flow, real-time subscriptions                     |

### Test Examples

```typescript
// Unit: Waitlist promotion
describe('WaitlistService', () => {
  it('should promote the attendee with the lowest waitlist position', async () => { ... });
  it('should reindex remaining waitlist positions after promotion', async () => { ... });
  it('should not promote if no waitlisted attendees exist', async () => { ... });
});

// Integration: Event creation
describe('EventResolver (integration)', () => {
  it('should create an event and publish event.created to NATS', async () => { ... });
  it('should auto-generate a unique slug from the title', async () => { ... });
  it('should reject creation with past startDate', async () => { ... });
});

// E2E: Full attendance flow
describe('Attendance Flow (e2e)', () => {
  it('should register, hit max capacity, waitlist next user, cancel first, promote waitlisted', async () => { ... });
});
```

---

## 16. Implementation Phases

### Phase 1 — Foundation (Weeks 1–3)

- [ ] Monorepo setup (Turborepo, shared packages, TypeScript config)
- [ ] Docker Compose for all infrastructure (PostgreSQL ×6, Redis, NATS)
- [ ] Auth Service: register, login, JWT, refresh tokens
- [ ] Event Service: CRUD, status transitions, slug generation
- [ ] Location Service: CRUD, PostGIS setup, geo-queries
- [ ] API Gateway: Apollo Router, schema composition, JWT verification
- [ ] CI pipeline (lint, type-check, unit tests)

### Phase 2 — Core Features (Weeks 4–6)

- [ ] Attendance Service: register, cancel, capacity enforcement
- [ ] Waitlist logic: automatic waitlisting and promotion
- [ ] NATS integration: domain event publishing and consuming
- [ ] Event auto-confirmation (min attendees reached)
- [ ] Denormalized attendee counter sync
- [ ] API key authentication and scopes
- [ ] Rate limiting (Redis sliding window)
- [ ] Integration tests for all services

### Phase 3 — Real-time & Notifications (Weeks 7–8)

- [ ] GraphQL Subscriptions (Notification Service)
- [ ] Redis Pub/Sub for horizontal subscription scaling
- [ ] Webhook registration, delivery, retry, and circuit breaker
- [ ] HMAC webhook signature verification
- [ ] Webhook delivery logging and monitoring

### Phase 4 — Payments & Advanced Features (Weeks 9–10)

- [ ] Payment Service: initiate, confirm, refund flows
- [ ] PAF dynamic split calculation
- [ ] Recurring events (RRULE storage and occurrence expansion)
- [ ] Full-text search (PostgreSQL tsvector)
- [ ] Query complexity analysis and depth limiting
- [ ] Cursor-based pagination across all list queries

### Phase 5 — Production Readiness (Weeks 11–12)

- [ ] Kubernetes manifests / Helm charts
- [ ] Health check endpoints (liveness, readiness)
- [ ] Prometheus metrics + Grafana dashboards
- [ ] OpenTelemetry distributed tracing
- [ ] Structured logging (Pino) with correlation IDs
- [ ] Security hardening (Helmet, CORS, input sanitization)
- [ ] E2E test suite
- [ ] API documentation and developer onboarding guide
- [ ] Load testing (k6 or Artillery)
- [ ] CD pipeline (automated deployment)

---

## 17. Appendix

### Environment Variables (.env.example)

```bash
# ─── General ───
NODE_ENV=development
LOG_LEVEL=debug

# ─── Auth Service ───
AUTH_DB_URL=postgresql://auth_user:password@localhost:5432/auth_db
JWT_PRIVATE_KEY_PATH=./keys/private.pem
JWT_PUBLIC_KEY_PATH=./keys/public.pem
JWT_ACCESS_TOKEN_EXPIRY=15m
JWT_REFRESH_TOKEN_EXPIRY=7d
BCRYPT_ROUNDS=12

# ─── Event Service ───
EVENTS_DB_URL=postgresql://events_user:password@localhost:5433/events_db

# ─── Location Service ───
LOCATIONS_DB_URL=postgresql://locations_user:password@localhost:5434/locations_db

# ─── Attendance Service ───
ATTENDANCE_DB_URL=postgresql://attendance_user:password@localhost:5435/attendance_db

# ─── Notification Service ───
NOTIFICATIONS_DB_URL=postgresql://notifications_user:password@localhost:5436/notifications_db
WEBHOOK_MAX_RETRIES=3
WEBHOOK_CIRCUIT_BREAKER_THRESHOLD=10

# ─── Payment Service ───
PAYMENTS_DB_URL=postgresql://payments_user:password@localhost:5437/payments_db

# ─── Infrastructure ───
NATS_URL=nats://localhost:4222
REDIS_URL=redis://localhost:6379

# ─── Rate Limiting ───
RATE_LIMIT_FREE_QUERIES=60
RATE_LIMIT_FREE_MUTATIONS=20
RATE_LIMIT_FREE_SUBSCRIPTIONS=5

# ─── API Gateway ───
GATEWAY_PORT=4000
CORS_ALLOWED_ORIGINS=http://localhost:3000,https://myapp.com
QUERY_DEPTH_LIMIT=10
QUERY_COMPLEXITY_LIMIT=1000
```

### Useful Commands

```bash
# Setup
./scripts/setup.sh                    # Install deps, generate Prisma clients, build protos

# Development
docker compose up -d                  # Start all infrastructure
turbo dev                             # Start all services in dev mode (hot reload)

# Testing
turbo test                            # Run all unit tests
turbo test:integration                # Run all integration tests
turbo test:e2e                        # Run E2E tests (requires docker compose up)

# Database
turbo prisma:migrate                  # Run migrations for all services
turbo prisma:studio                   # Open Prisma Studio for all services
./scripts/seed.sh                     # Seed databases with test data

# Code quality
turbo lint                            # Lint all services
turbo type-check                      # TypeScript type checking
turbo build                           # Build all services

# Docker
docker compose build                  # Build all service images
docker compose up                     # Start everything (infra + services)
docker compose logs -f event-service  # Follow logs for a specific service
```

---

> **This document serves as the complete product specification for EventHub. It is intended to be used as the primary reference for implementation. Each section contains enough detail for a developer to implement the described functionality without additional context.**
>
