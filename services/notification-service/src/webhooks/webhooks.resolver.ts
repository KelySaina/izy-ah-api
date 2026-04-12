import { Resolver, Query, Mutation, Args, Int } from '@nestjs/graphql';
import { Webhook, WebhookDelivery } from './models/webhook.model';
import { WebhookDeliveryConnection } from './models/webhook-delivery-connection.model';
import { WebhooksService } from './webhooks.service';
import { WebhookEventType } from '@eventhub/shared-types';
import { CurrentUser } from '../auth/current-user.decorator';

@Resolver(() => Webhook)
export class WebhooksResolver {
  constructor(private readonly webhooksService: WebhooksService) {}

  @Query(() => [Webhook])
  async myWebhooks(
    @CurrentUser() user?: { userId: string },
  ): Promise<Webhook[]> {
    const userId = user?.userId;
    if (!userId) throw new Error('Authentication required');
    return this.webhooksService.findByUserId(userId) as any;
  }

  @Query(() => WebhookDeliveryConnection)
  async webhookDeliveries(
    @Args('webhookId') webhookId: string,
    @Args('first', { type: () => Int, defaultValue: 20 }) first?: number,
    @Args('after', { nullable: true }) after?: string,
  ): Promise<WebhookDeliveryConnection> {
    return this.webhooksService.findDeliveries(webhookId, first, after) as any;
  }

  @Mutation(() => Webhook)
  async registerWebhook(
    @Args('url') url: string,
    @Args('events', { type: () => [WebhookEventType] }) events: WebhookEventType[],
    @Args('secret', { nullable: true }) secret?: string,
    @CurrentUser() user?: { userId: string },
  ): Promise<Webhook> {
    const userId = user?.userId;
    if (!userId) throw new Error('Authentication required');
    return this.webhooksService.register(userId, url, events, secret) as any;
  }

  @Mutation(() => Webhook)
  async updateWebhook(
    @Args('id') id: string,
    @Args('url', { nullable: true }) url?: string,
    @Args('events', { type: () => [WebhookEventType], nullable: true }) events?: WebhookEventType[],
    @Args('isActive', { nullable: true }) isActive?: boolean,
    @CurrentUser() user?: { userId: string },
  ): Promise<Webhook> {
    const userId = user?.userId;
    if (!userId) throw new Error('Authentication required');
    return this.webhooksService.update(id, userId, { url, events, isActive }) as any;
  }

  @Mutation(() => Boolean)
  async deleteWebhook(
    @Args('id') id: string,
    @CurrentUser() user?: { userId: string },
  ): Promise<boolean> {
    const userId = user?.userId;
    if (!userId) throw new Error('Authentication required');
    return this.webhooksService.delete(id, userId);
  }

  @Mutation(() => WebhookDelivery)
  async testWebhook(
    @Args('id') id: string,
    @CurrentUser() user?: { userId: string },
  ): Promise<WebhookDelivery> {
    const userId = user?.userId;
    if (!userId) throw new Error('Authentication required');
    return this.webhooksService.testWebhook(id, userId) as any;
  }
}
