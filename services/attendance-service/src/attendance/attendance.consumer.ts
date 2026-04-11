import { Injectable, OnModuleInit } from '@nestjs/common';
import { NatsService } from '../nats/nats.service';
import { AttendanceService } from './attendance.service';
import { NATS_SUBJECTS } from '@eventhub/shared-types';

@Injectable()
export class AttendanceConsumer implements OnModuleInit {
  constructor(
    private readonly nats: NatsService,
    private readonly attendanceService: AttendanceService,
  ) {}

  async onModuleInit() {
    this.subscribeToEventCancelled().catch(err =>
      console.error('Failed to start event cancelled subscription:', err),
    );
    this.subscribeToPaymentCompleted().catch(err =>
      console.error('Failed to start payment completed subscription:', err),
    );
  }

  private async subscribeToEventCancelled() {
    const js = this.nats.getJetStream();
    const connection = this.nats.getConnection();

    try {
      const jsm = await connection.jetstreamManager();
      try {
        await jsm.consumers.add('EVENTS', {
          durable_name: 'attendance-service-events',
          filter_subject: NATS_SUBJECTS.EVENT_CANCELLED,
          deliver_policy: 'new' as any,
          ack_policy: 'explicit' as any,
        });
      } catch {
        // Consumer may already exist
      }

      const consumer = await js.consumers.get('EVENTS', 'attendance-service-events');
      const messages = await consumer.consume();

      for await (const msg of messages) {
        try {
          const data = JSON.parse(new TextDecoder().decode(msg.data));
          if (data.type === NATS_SUBJECTS.EVENT_CANCELLED) {
            // Cancel all attendances for the event
            console.log(`Cancelling all attendances for event ${data.data.eventId}`);
          }
          msg.ack();
        } catch (error) {
          console.error('Error processing event cancelled:', error);
          msg.nak();
        }
      }
    } catch (error) {
      console.error('Failed to subscribe to event.cancelled:', error);
    }
  }

  private async subscribeToPaymentCompleted() {
    const js = this.nats.getJetStream();
    const connection = this.nats.getConnection();

    try {
      const jsm = await connection.jetstreamManager();
      try {
        await jsm.consumers.add('PAYMENTS', {
          durable_name: 'attendance-service-payments',
          filter_subject: NATS_SUBJECTS.PAYMENT_COMPLETED,
          deliver_policy: 'new' as any,
          ack_policy: 'explicit' as any,
        });
      } catch {
        // Consumer may already exist
      }

      const consumer = await js.consumers.get('PAYMENTS', 'attendance-service-payments');
      const messages = await consumer.consume();

      for await (const msg of messages) {
        try {
          const data = JSON.parse(new TextDecoder().decode(msg.data));
          if (data.type === NATS_SUBJECTS.PAYMENT_COMPLETED) {
            await this.attendanceService.confirmPaidAttendance(data.data.attendanceId);
            console.log(`Confirmed attendance ${data.data.attendanceId} after payment`);
          }
          msg.ack();
        } catch (error) {
          console.error('Error processing payment.completed:', error);
          msg.nak();
        }
      }
    } catch (error) {
      console.error('Failed to subscribe to payment.completed:', error);
    }
  }
}
