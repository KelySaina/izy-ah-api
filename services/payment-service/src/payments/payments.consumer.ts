import { Injectable, OnModuleInit } from '@nestjs/common';
import { NatsService } from '../nats/nats.service';
import { PaymentsService } from './payments.service';
import { NATS_SUBJECTS } from '@eventhub/shared-types';

@Injectable()
export class PaymentsConsumer implements OnModuleInit {
  constructor(
    private readonly nats: NatsService,
    private readonly paymentsService: PaymentsService,
  ) {}

  async onModuleInit() {
    this.subscribeToAttendanceEvents().catch(err =>
      console.error('Failed to start attendance events subscription:', err),
    );
    this.subscribeToEventCancelled().catch(err =>
      console.error('Failed to start event cancelled subscription:', err),
    );
  }

  private async subscribeToAttendanceEvents() {
    const connection = this.nats.getConnection();
    const js = this.nats.getJetStream();
    const jsm = await connection.jetstreamManager();

    try {
      try {
        await jsm.consumers.add('ATTENDANCE', {
          durable_name: 'payment-service-attendance',
          filter_subject: 'attendance.>',
          deliver_policy: 'new' as any,
          ack_policy: 'explicit' as any,
        });
      } catch { /* consumer may exist */ }

      const consumer = await js.consumers.get('ATTENDANCE', 'payment-service-attendance');
      const messages = await consumer.consume();

      for await (const msg of messages) {
        try {
          const data = JSON.parse(new TextDecoder().decode(msg.data));

          if (data.type === NATS_SUBJECTS.ATTENDANCE_REGISTERED && data.data.pricingType && data.data.pricingType !== 'FREE') {
            // Auto-initiate payment for non-free events
            console.log(`Auto-initiating payment for attendance ${data.data.attendanceId}, pricingType=${data.data.pricingType}`);
            try {
              await this.paymentsService.initiatePayment(
                data.data.attendanceId,
                data.data.eventId,
                data.data.userId,
                data.data.price || 0,
                data.data.currency || 'EUR',
                data.data.pricingType,
              );
              console.log(`Payment created for attendance ${data.data.attendanceId}`);
            } catch (err: any) {
              console.error(`Failed to create payment for attendance ${data.data.attendanceId}:`, err.message);
            }
          }

          if (data.type === NATS_SUBJECTS.ATTENDANCE_CANCELLED) {
            // Trigger refund if applicable
            console.log(`Processing refund for attendance ${data.data.attendanceId}`);
          }

          msg.ack();
        } catch (error) {
          console.error('Error processing attendance event:', error);
          msg.nak();
        }
      }
    } catch (error) {
      console.error('Failed to subscribe to attendance events:', error);
    }
  }

  private async subscribeToEventCancelled() {
    const connection = this.nats.getConnection();
    const js = this.nats.getJetStream();
    const jsm = await connection.jetstreamManager();

    try {
      try {
        await jsm.consumers.add('EVENTS', {
          durable_name: 'payment-service-events',
          filter_subject: NATS_SUBJECTS.EVENT_CANCELLED,
          deliver_policy: 'new' as any,
          ack_policy: 'explicit' as any,
        });
      } catch { /* consumer may exist */ }

      const consumer = await js.consumers.get('EVENTS', 'payment-service-events');
      const messages = await consumer.consume();

      for await (const msg of messages) {
        try {
          const data = JSON.parse(new TextDecoder().decode(msg.data));
          if (data.type === NATS_SUBJECTS.EVENT_CANCELLED) {
            console.log(`Triggering refunds for cancelled event ${data.data.eventId}`);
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
}
