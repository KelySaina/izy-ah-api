import { Injectable, OnModuleInit, Inject } from '@nestjs/common';
import { NatsService } from '../nats/nats.service';
import { WebhooksService } from '../webhooks/webhooks.service';
import { RedisPubSub } from 'graphql-redis-subscriptions';
import { PUB_SUB } from '../subscriptions/pubsub.provider';

@Injectable()
export class DomainEventConsumer implements OnModuleInit {
  constructor(
    private readonly nats: NatsService,
    private readonly webhooksService: WebhooksService,
    @Inject(PUB_SUB) private readonly pubSub: RedisPubSub,
  ) {}

  async onModuleInit() {
    this.subscribeToAllEvents().catch(err =>
      console.error('Failed to start domain event subscriptions:', err),
    );
  }

  private async subscribeToAllEvents() {
    const connection = this.nats.getConnection();
    const js = this.nats.getJetStream();
    const jsm = await connection.jetstreamManager();

    // Subscribe to all streams
    const streams = ['EVENTS', 'ATTENDANCE', 'PAYMENTS'];

    for (const streamName of streams) {
      try {
        try {
          await jsm.consumers.add(streamName, {
            durable_name: `notification-service-${streamName.toLowerCase()}`,
            deliver_policy: 'new' as any,
            ack_policy: 'explicit' as any,
          });
        } catch {
          // Consumer may already exist
        }

        const consumer = await js.consumers.get(
          streamName,
          `notification-service-${streamName.toLowerCase()}`,
        );
        this.consumeStream(consumer, streamName);
      } catch (error) {
        console.error(`Failed to subscribe to ${streamName}:`, error);
      }
    }
  }

  private async consumeStream(consumer: any, streamName: string) {
    try {
      const messages = await consumer.consume();

      for await (const msg of messages) {
        try {
          const data = JSON.parse(new TextDecoder().decode(msg.data));
          await this.handleDomainEvent(data);
          msg.ack();
        } catch (error) {
          console.error(`Error processing ${streamName} message:`, error);
          msg.nak();
        }
      }
    } catch (error) {
      console.error(`Error consuming ${streamName}:`, error);
    }
  }

  private async handleDomainEvent(event: any) {
    const eventType = event.type;
    const eventData = event.data;

    // Dispatch to webhooks
    await this.webhooksService.deliverWebhook(eventType, eventData);

    // Publish to GraphQL subscriptions
    switch (eventType) {
      case 'attendance.count.changed':
        this.pubSub.publish('attendeeCountChanged', {
          attendeeCountChanged: {
            eventId: eventData.eventId,
            currentAttendees: eventData.currentAttendees,
            spotsRemaining: null,
            isConfirmed: false,
            isFull: false,
          },
        });
        break;

      case 'attendance.registered':
        this.pubSub.publish('attendeeJoined', {
          attendeeJoined: {
            attendanceId: eventData.attendanceId,
            eventId: eventData.eventId,
            userId: eventData.userId,
          },
        });
        break;

      case 'attendance.cancelled':
        this.pubSub.publish('attendeeLeft', {
          attendeeLeft: {
            attendanceId: eventData.attendanceId,
            eventId: eventData.eventId,
            userId: eventData.userId,
          },
        });
        break;

      case 'attendance.promoted':
        this.pubSub.publish('waitlistPromoted', {
          waitlistPromoted: {
            attendanceId: eventData.attendanceId,
            eventId: eventData.eventId,
            userId: eventData.userId,
          },
        });
        break;

      case 'event.updated':
        this.pubSub.publish('eventUpdated', {
          eventUpdated: { eventId: eventData.eventId },
        });
        break;

      case 'event.cancelled':
        this.pubSub.publish('eventCancelled', {
          eventCancelled: { eventId: eventData.eventId, reason: eventData.reason },
        });
        break;

      case 'event.confirmed':
        this.pubSub.publish('eventConfirmed', {
          eventConfirmed: { eventId: eventData.eventId, title: eventData.title },
        });
        break;

      case 'event.published':
        if (eventData.isPublic) {
          this.pubSub.publish('newPublicEvent', {
            newPublicEvent: { eventId: eventData.eventId, title: eventData.title, organizerId: eventData.organizerId },
          });
          if (eventData.city) {
            this.pubSub.publish('newEventInCity', {
              newEventInCity: { eventId: eventData.eventId, title: eventData.title, city: eventData.city },
            });
          }
        }
        break;
    }
  }
}
