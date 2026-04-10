import { Injectable, OnModuleInit } from '@nestjs/common';
import { NatsService } from '../nats/nats.service';
import { EventsService } from './events.service';
import { NATS_SUBJECTS } from '@eventhub/shared-types';

@Injectable()
export class EventsConsumer implements OnModuleInit {
  constructor(
    private readonly nats: NatsService,
    private readonly eventsService: EventsService,
  ) {}

  async onModuleInit() {
    await this.subscribeToAttendanceCountChanged();
  }

  private async subscribeToAttendanceCountChanged() {
    const js = this.nats.getJetStream();

    try {
      const consumer = await js.consumers.get('ATTENDANCE', 'event-service-attendance');
      this.consumeMessages(consumer);
    } catch {
      // Consumer doesn't exist yet — create it
      const connection = this.nats.getConnection();
      const jsm = await connection.jetstreamManager();
      await jsm.consumers.add('ATTENDANCE', {
        durable_name: 'event-service-attendance',
        filter_subject: NATS_SUBJECTS.ATTENDANCE_COUNT_CHANGED,
        deliver_policy: 'new' as any,
        ack_policy: 'explicit' as any,
      });
      const consumer = await js.consumers.get('ATTENDANCE', 'event-service-attendance');
      this.consumeMessages(consumer);
    }
  }

  private async consumeMessages(consumer: any) {
    const messages = await consumer.consume();
    for await (const msg of messages) {
      try {
        const data = JSON.parse(new TextDecoder().decode(msg.data));
        if (data.type === NATS_SUBJECTS.ATTENDANCE_COUNT_CHANGED) {
          await this.eventsService.updateAttendeeCount(
            data.data.eventId,
            data.data.delta,
          );
        }
        msg.ack();
      } catch (error) {
        console.error('Error processing attendance count change:', error);
        msg.nak();
      }
    }
  }
}
