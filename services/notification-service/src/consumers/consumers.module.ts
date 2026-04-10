import { Module } from '@nestjs/common';
import { DomainEventConsumer } from './domain-event.consumer';
import { WebhooksModule } from '../webhooks/webhooks.module';
import { SubscriptionsModule } from '../subscriptions/subscriptions.module';

@Module({
  imports: [WebhooksModule, SubscriptionsModule],
  providers: [DomainEventConsumer],
})
export class ConsumersModule {}
