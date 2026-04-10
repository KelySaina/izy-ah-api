/**
 * E2E test: Full event lifecycle through the Event Service GraphQL API.
 */
import { Test } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import * as request from 'supertest';
import { AppModule } from '../src/app.module';

describe('Event Lifecycle (e2e)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    await app.init();
  });

  afterAll(async () => {
    await app?.close();
  });

  it('should create, publish, and cancel an event', async () => {
    // Create
    const createRes = await request(app.getHttpServer())
      .post('/graphql')
      .send({
        query: `mutation {
          createEvent(input: {
            title: "E2E Test Event"
            type: MEETUP
            startDate: "2026-06-01T10:00:00Z"
            locationId: "loc-e2e"
            minAttendees: 2
            pricingType: FREE
          }) { id slug status }
        }`,
      });

    expect(createRes.body.data?.createEvent?.status).toBe('DRAFT');
    const eventId = createRes.body.data?.createEvent?.id;

    if (!eventId) return; // Skip if create failed (DB not available)

    // Publish
    const publishRes = await request(app.getHttpServer())
      .post('/graphql')
      .send({
        query: `mutation { publishEvent(id: "${eventId}") { status } }`,
      });

    expect(publishRes.body.data?.publishEvent?.status).toBe('PUBLISHED');

    // Cancel
    const cancelRes = await request(app.getHttpServer())
      .post('/graphql')
      .send({
        query: `mutation { cancelEvent(id: "${eventId}") { status } }`,
      });

    expect(cancelRes.body.data?.cancelEvent?.status).toBe('CANCELLED');
  });
});
