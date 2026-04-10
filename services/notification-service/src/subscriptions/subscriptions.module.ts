import { Module } from '@nestjs/common';
import { SubscriptionsResolver } from './subscriptions.resolver';
import { PubSubProvider } from './pubsub.provider';

@Module({
  providers: [PubSubProvider, SubscriptionsResolver],
  exports: [PubSubProvider],
})
export class SubscriptionsModule {}
