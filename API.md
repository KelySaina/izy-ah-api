# IzyAh — GraphQL API Documentation

**Endpoint:** `http://localhost:14000/graphql`
**Protocol:** GraphQL over HTTP (POST)
**Real-time:** GraphQL Subscriptions via WebSocket (`ws://localhost:14000/graphql`)

---

## Table of Contents

- [Authentication](#authentication)
- [Headers](#headers)
- [Enums](#enums)
- [Auth Service](#auth-service)
- [Events Service](#events-service)
- [Locations Service](#locations-service)
- [Attendance Service](#attendance-service)
- [Payments Service](#payments-service)
- [Notifications — Webhooks](#notifications--webhooks)
- [Notifications — Subscriptions (Real-time)](#notifications--subscriptions-real-time)
- [Pagination](#pagination)
- [Error Handling](#error-handling)

---

## Authentication

The API uses **JWT Bearer tokens**. Obtain a token pair via `register` or `login`, then pass the access token in the `Authorization` header.

```
Authorization: Bearer <accessToken>
```

API keys are also supported for third-party integrations:

```
X-Api-Key: <apiKey>
```

---

## Headers

| Header              | Required | Description                          |
|---------------------|----------|--------------------------------------|
| `Authorization`     | For protected operations | `Bearer <JWT>` |
| `X-Api-Key`         | Alternative auth | Scoped API key     |
| `X-Correlation-Id`  | Optional | Request tracing ID (auto-generated if absent) |
| `X-Idempotency-Key` | Optional | Prevents duplicate mutations         |
| `Content-Type`      | Yes      | `application/json`                   |

---

## Enums

### EventType
```
CONCERT | MEETUP | WORKSHOP | PARTY | CONFERENCE | SPORT | FESTIVAL | OTHER
```

### EventStatus
```
DRAFT | PUBLISHED | CANCELLED | COMPLETED | POSTPONED | CONFIRMED
```

### PricingType
```
FREE | COTISATION | PAF
```

### LocationType
```
INDOOR | OUTDOOR | VIRTUAL | HYBRID
```

### AttendanceStatus
```
REGISTERED | CONFIRMED | WAITLISTED | CANCELLED | ATTENDED
```

### PaymentStatus
```
PENDING | PAID | FAILED | REFUNDED | NA
```

### UserRole
```
ADMIN | ORGANIZER | ATTENDEE | API_CONSUMER
```

### WebhookEventType
```
event.created | event.updated | event.published | event.cancelled
event.confirmed | event.completed | attendance.registered
attendance.cancelled | attendance.promoted | attendance.count.changed
payment.completed | payment.refunded
```

### SortDirection
```
ASC | DESC
```

### EventSortField
```
START_DATE | CREATED_AT | TITLE | CURRENT_ATTENDEES
```

### API Scopes (for API keys)
```
events:read | events:write | locations:read | locations:write
attendance:read | attendance:write | webhooks:manage
```

---

## Auth Service

### `mutation register` — Create a new account

```graphql
mutation {
  register(email: "user@example.com", password: "securePass123", name: "John Doe") {
    accessToken
    refreshToken
    user {
      id
      email
      name
      role
    }
  }
}
```

### `mutation login` — Sign in

```graphql
mutation {
  login(email: "user@example.com", password: "securePass123") {
    accessToken
    refreshToken
    user {
      id
      email
      name
      role
    }
  }
}
```

### `mutation refreshToken` — Refresh an expired access token

```graphql
mutation {
  refreshToken(refreshToken: "eyJ...") {
    accessToken
    refreshToken
  }
}
```

### `mutation logout` — Invalidate a refresh token

```graphql
mutation {
  logout(refreshToken: "eyJ...")
}
```

### `query me` — Get current user 🔒

```graphql
query {
  me {
    id
    email
    name
    role
    createdAt
  }
}
```

### `query myApiKeys` — List my API keys 🔒

```graphql
query {
  myApiKeys {
    id
    name
    prefix
    scopes
    expiresAt
    createdAt
  }
}
```

### `mutation createApiKey` — Create an API key 🔒

```graphql
mutation {
  createApiKey(name: "My App", scopes: ["events:read", "locations:read"], expiresInDays: 90) {
    id
    name
    key          # Only returned once!
    prefix
    scopes
    expiresAt
  }
}
```

### `mutation revokeApiKey` — Revoke an API key 🔒

```graphql
mutation {
  revokeApiKey(id: "key-uuid")
}
```

---

## Events Service

### `query events` — List events (paginated, filterable)

```graphql
query {
  events(
    filter: {
      type: [CONCERT, FESTIVAL]
      status: [PUBLISHED]
      pricingType: [FREE]
      city: "Antananarivo"
      startDateFrom: "2026-05-01"
      startDateTo: "2026-06-01"
      nearLocation: { latitude: -18.91, longitude: 47.52, radiusKm: 15 }
    }
    sort: { field: START_DATE, direction: ASC }
    first: 10
    after: "cursor..."
  ) {
    edges {
      cursor
      node {
        id
        title
        slug
        description
        type
        status
        startDate
        endDate
        locationId
        location { id name city }
        organizerId
        minAttendees
        maxAttendees
        currentAttendees
        pricingType
        price
        currency
        tags
        images
        metadata
        isPublic
        createdAt
        updatedAt
      }
    }
    pageInfo {
      hasNextPage
      endCursor
    }
    totalCount
  }
}
```

### `query event` — Get a single event by ID or slug

```graphql
query {
  event(id: "event-uuid") {
    id
    title
    slug
    type
    status
    startDate
    endDate
    attendees(first: 5) {
      edges { node { id userId status } }
    }
  }
}

# Or by slug:
query {
  event(slug: "concert-jazz-2026") {
    id
    title
  }
}
```

### `query upcomingEvents` — Get upcoming events

```graphql
query {
  upcomingEvents(first: 5) {
    id
    title
    startDate
    type
  }
}
```

### `query searchEvents` — Full-text search

```graphql
query {
  searchEvents(query: "jazz", first: 10) {
    id
    title
    description
    startDate
  }
}
```

### `query generateOccurrences` — Expand recurrence occurrences

```graphql
query {
  generateOccurrences(
    eventId: "event-uuid"
    from: "2026-05-01"
    to: "2026-12-31"
  ) {
    date
    startTime
    endTime
  }
}
```

### `mutation createEvent` — Create an event 🔒 `ADMIN` `ORGANIZER`

```graphql
mutation {
  createEvent(input: {
    title: "Jazz Night"
    description: "Live jazz performance"
    type: CONCERT
    startDate: "2026-06-15T20:00:00Z"
    endDate: "2026-06-15T23:00:00Z"
    locationId: "location-uuid"
    minAttendees: 10
    maxAttendees: 200
    pricingType: PAF
    price: 5000
    currency: "MGA"
    tags: ["jazz", "music", "live"]
    isPublic: true
  }) {
    id
    title
    slug
    status
  }
}
```

### `mutation updateEvent` — Update an event 🔒 `ADMIN` `ORGANIZER`

```graphql
mutation {
  updateEvent(id: "event-uuid", input: {
    title: "Jazz Night — Updated"
    maxAttendees: 250
  }) {
    id
    title
    maxAttendees
  }
}
```

### `mutation deleteEvent` — Delete an event 🔒 `ADMIN` `ORGANIZER`

```graphql
mutation {
  deleteEvent(id: "event-uuid")
}
```

### `mutation publishEvent` — Publish a draft event 🔒 `ADMIN` `ORGANIZER`

```graphql
mutation {
  publishEvent(id: "event-uuid") {
    id
    status  # → PUBLISHED
  }
}
```

### `mutation cancelEvent` — Cancel an event 🔒 `ADMIN` `ORGANIZER`

```graphql
mutation {
  cancelEvent(id: "event-uuid", reason: "Weather conditions") {
    id
    status  # → CANCELLED
  }
}
```

---

## Locations Service

### `query locations` — List locations (paginated, filterable)

```graphql
query {
  locations(city: "Antananarivo", type: INDOOR, first: 10) {
    edges {
      node {
        id
        name
        address
        city
        country
        latitude
        longitude
        type
        capacity
      }
    }
    pageInfo { hasNextPage endCursor }
    totalCount
  }
}
```

### `query location` — Get a single location

```graphql
query {
  location(id: "location-uuid") {
    id
    name
    address
    city
    country
    latitude
    longitude
    type
    capacity
  }
}
```

### `query nearbyLocations` — Geo-search (PostGIS)

```graphql
query {
  nearbyLocations(latitude: -18.91, longitude: 47.52, radiusKm: 5, first: 10) {
    id
    name
    city
    latitude
    longitude
  }
}
```

### `mutation createLocation` — Create a location

```graphql
mutation {
  createLocation(input: {
    name: "Palais des Sports"
    address: "Rue du Sport, Mahamasina"
    city: "Antananarivo"
    country: "Madagascar"
    latitude: -18.9137
    longitude: 47.5226
    type: INDOOR
    capacity: 5000
  }) {
    id
    name
  }
}
```

### `mutation updateLocation` — Update a location

```graphql
mutation {
  updateLocation(id: "location-uuid", input: {
    capacity: 6000
  }) {
    id
    name
    capacity
  }
}
```

---

## Attendance Service

### `mutation attendEvent` — Register to attend an event

```graphql
mutation {
  attendEvent(eventId: "event-uuid") {
    id
    eventId
    userId
    status     # REGISTERED or WAITLISTED if full
    createdAt
  }
}
```

### `mutation cancelAttendance` — Cancel attendance

```graphql
mutation {
  cancelAttendance(eventId: "event-uuid")
}
```

### `mutation updateAttendanceStatus` — Update attendance status 🔒 `ADMIN` `ORGANIZER`

```graphql
mutation {
  updateAttendanceStatus(
    eventId: "event-uuid"
    userId: "user-uuid"
    status: CONFIRMED
  ) {
    id
    status
  }
}
```

### Event → attendees (federated field)

```graphql
query {
  event(id: "event-uuid") {
    title
    attendees(status: CONFIRMED, first: 50) {
      edges {
        node {
          id
          userId
          status
          createdAt
        }
      }
      totalCount
    }
  }
}
```

### User → attendingEvents (federated field)

```graphql
query {
  me {
    name
    attendingEvents(first: 10) {
      edges {
        node {
          id
          eventId
          status
        }
      }
    }
  }
}
```

---

## Payments Service

### `query myPayments` — List my payments 🔒

```graphql
query {
  myPayments(first: 20) {
    edges {
      node {
        id
        attendanceId
        eventId
        amount
        currency
        status
        pricingType
        providerRef
        createdAt
      }
    }
    pageInfo { hasNextPage endCursor }
  }
}
```

### `query payment` — Get a single payment

```graphql
query {
  payment(id: "payment-uuid") {
    id
    amount
    currency
    status
    pricingType
  }
}
```

### `mutation initiatePayment` — Start a payment flow

```graphql
mutation {
  initiatePayment(attendanceId: "attendance-uuid", paymentProvider: "stripe") {
    id
    status    # PENDING
    amount
    currency
  }
}
```

### `mutation confirmPayment` — Confirm after provider callback

```graphql
mutation {
  confirmPayment(paymentId: "payment-uuid", providerRef: "stripe_pi_xxx") {
    id
    status    # PAID
    providerRef
  }
}
```

### `mutation requestRefund` — Request a refund

```graphql
mutation {
  requestRefund(paymentId: "payment-uuid", reason: "Event cancelled") {
    id
    status    # REFUNDED
  }
}
```

---

## Notifications — Webhooks

### `query myWebhooks` — List registered webhooks 🔒

```graphql
query {
  myWebhooks {
    id
    url
    events
    isActive
    createdAt
  }
}
```

### `query webhookDeliveries` — Delivery history for a webhook

```graphql
query {
  webhookDeliveries(webhookId: "webhook-uuid", first: 20) {
    edges {
      node {
        id
        eventType
        statusCode
        success
        attempt
        deliveredAt
      }
    }
    pageInfo { hasNextPage endCursor }
  }
}
```

### `mutation registerWebhook` — Register a webhook endpoint

```graphql
mutation {
  registerWebhook(
    url: "https://myapp.com/webhooks/eventhub"
    events: ["event.created", "event.cancelled", "attendance.registered"]
    secret: "my-webhook-secret"
  ) {
    id
    url
    events
    isActive
  }
}
```

Webhook payloads are signed with HMAC-SHA256 in the `X-Webhook-Signature` header.

### `mutation updateWebhook` — Update a webhook

```graphql
mutation {
  updateWebhook(id: "webhook-uuid", events: ["event.created"], isActive: false) {
    id
    events
    isActive
  }
}
```

### `mutation deleteWebhook` — Delete a webhook

```graphql
mutation {
  deleteWebhook(id: "webhook-uuid")
}
```

### `mutation testWebhook` — Send a test delivery

```graphql
mutation {
  testWebhook(id: "webhook-uuid") {
    id
    statusCode
    success
  }
}
```

---

## Notifications — Subscriptions (Real-time)

Connect via WebSocket to `ws://localhost:14000/graphql` to receive real-time updates.

### `subscription attendeeCountChanged` — Live attendee count

```graphql
subscription {
  attendeeCountChanged(eventId: "event-uuid") {
    eventId
    currentAttendees
    spotsRemaining
    isConfirmed
    isFull
  }
}
```

### `subscription eventUpdated` — Event was updated

```graphql
subscription {
  eventUpdated(eventId: "event-uuid") {
    eventId
    title
    organizerId
  }
}
```

### `subscription eventCancelled` — Event was cancelled

```graphql
subscription {
  eventCancelled(eventId: "event-uuid") {
    eventId
    reason
  }
}
```

### `subscription eventConfirmed` — Event reached min attendees

```graphql
subscription {
  eventConfirmed(eventId: "event-uuid") {
    eventId
    title
  }
}
```

### `subscription attendeeJoined` — Someone joined an event

```graphql
subscription {
  attendeeJoined(eventId: "event-uuid") {
    attendanceId
    eventId
    userId
  }
}
```

### `subscription attendeeLeft` — Someone left an event

```graphql
subscription {
  attendeeLeft(eventId: "event-uuid") {
    attendanceId
    eventId
    userId
  }
}
```

### `subscription waitlistPromoted` — Waitlisted user promoted

```graphql
subscription {
  waitlistPromoted(eventId: "event-uuid") {
    attendanceId
    eventId
    userId
  }
}
```

### `subscription newEventInCity` — New event in a city

```graphql
subscription {
  newEventInCity(city: "Antananarivo") {
    eventId
    title
    organizerId
  }
}
```

### `subscription newPublicEvent` — Any new public event

```graphql
subscription {
  newPublicEvent {
    eventId
    title
  }
}
```

---

## Pagination

All list queries use **cursor-based pagination** (Relay-style):

```graphql
query {
  events(first: 10, after: "cursor...") {
    edges {
      cursor
      node { id title }
    }
    pageInfo {
      hasNextPage
      endCursor
    }
    totalCount
  }
}
```

| Argument | Type   | Description              |
|----------|--------|--------------------------|
| `first`  | Int    | Number of items (default 20) |
| `after`  | String | Cursor from previous page |

---

## Error Handling

Errors are returned in the standard GraphQL `errors` array:

```json
{
  "errors": [
    {
      "message": "Not authenticated",
      "extensions": {
        "code": "UNAUTHENTICATED"
      }
    }
  ],
  "data": null
}
```

Common error codes:

| Code                 | Description                           |
|----------------------|---------------------------------------|
| `UNAUTHENTICATED`   | Missing or invalid JWT / API key      |
| `FORBIDDEN`          | Insufficient permissions              |
| `BAD_USER_INPUT`     | Validation error                      |
| `NOT_FOUND`          | Resource does not exist               |
| `INTERNAL_SERVER_ERROR` | Unexpected server error            |

---

## Health Checks

Each service exposes REST health endpoints:

| Endpoint            | Port  | Description        |
|---------------------|-------|--------------------|
| `GET /health`       | 14000 | Gateway health     |
| `GET /health/ready` | 14000 | Readiness probe    |
| `GET /health/live`  | 14000 | Liveness probe     |

Individual services: Auth (4001), Events (4002), Locations (4003), Attendance (4004), Notifications (4005), Payments (4006).

---

## GraphQL Playground

Open **http://localhost:14000/graphql** in your browser to use the built-in Apollo Sandbox / GraphQL Playground for interactive exploration.
