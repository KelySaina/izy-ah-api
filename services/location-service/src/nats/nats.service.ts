import { Injectable, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { connect, NatsConnection, JetStreamClient } from 'nats';

@Injectable()
export class NatsService implements OnModuleInit, OnModuleDestroy {
  private connection!: NatsConnection;
  private js!: JetStreamClient;

  async onModuleInit() {
    this.connection = await connect({ servers: process.env.NATS_URL || 'nats://localhost:4222' });
    this.js = this.connection.jetstream();
  }

  async onModuleDestroy() { await this.connection?.drain(); }

  async publish(subject: string, data: unknown): Promise<void> {
    await this.js.publish(subject, new TextEncoder().encode(JSON.stringify(data)));
  }

  getConnection(): NatsConnection | null {
    return this.connection ?? null;
  }
}
