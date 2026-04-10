import { Injectable, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { connect, NatsConnection, JetStreamClient, JetStreamManager } from 'nats';
import { NATS_STREAMS } from '@eventhub/shared-types';

@Injectable()
export class NatsService implements OnModuleInit, OnModuleDestroy {
  private connection!: NatsConnection;
  private js!: JetStreamClient;

  async onModuleInit() {
    this.connection = await connect({ servers: process.env.NATS_URL || 'nats://localhost:4222' });
    this.js = this.connection.jetstream();

    const jsm: JetStreamManager = await this.connection.jetstreamManager();
    for (const stream of Object.values(NATS_STREAMS)) {
      try { await jsm.streams.info(stream.name); }
      catch {
        await jsm.streams.add({
          name: stream.name,
          subjects: [...stream.subjects],
          retention: 'limits' as any,
          max_age: 30 * 24 * 60 * 60 * 1_000_000_000, // 30 days for payments
        });
      }
    }
  }

  async onModuleDestroy() { await this.connection?.drain(); }

  async publish(subject: string, data: unknown): Promise<void> {
    await this.js.publish(subject, new TextEncoder().encode(JSON.stringify(data)));
  }

  getConnection(): NatsConnection { return this.connection; }
  getJetStream(): JetStreamClient { return this.js; }
}
