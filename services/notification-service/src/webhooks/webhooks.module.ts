import { Module } from '@nestjs/common';
import { WebhooksService } from './webhooks.service';
import { WebhooksResolver } from './webhooks.resolver';

@Module({
  providers: [WebhooksService, WebhooksResolver],
  exports: [WebhooksService],
})
export class WebhooksModule {}
