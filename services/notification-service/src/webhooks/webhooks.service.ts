import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { signWebhookPayload } from '@eventhub/shared-utils';
import { randomBytes } from 'crypto';
import { v4 as uuid } from 'uuid';

@Injectable()
export class WebhooksService {
  constructor(private readonly prisma: PrismaService) {}

  async register(userId: string, url: string, events: string[], secret?: string) {
    const webhookSecret = secret || randomBytes(32).toString('hex');

    return this.prisma.webhook.create({
      data: { userId, url, secret: webhookSecret, events },
    });
  }

  async update(id: string, userId: string, data: { url?: string; events?: string[]; isActive?: boolean }) {
    const webhook = await this.prisma.webhook.findFirst({ where: { id, userId } });
    if (!webhook) throw new NotFoundException('Webhook not found');

    return this.prisma.webhook.update({
      where: { id },
      data: {
        ...(data.url && { url: data.url }),
        ...(data.events && { events: data.events }),
        ...(data.isActive !== undefined && { isActive: data.isActive }),
      },
    });
  }

  async delete(id: string, userId: string) {
    const webhook = await this.prisma.webhook.findFirst({ where: { id, userId } });
    if (!webhook) throw new NotFoundException('Webhook not found');

    await this.prisma.webhook.delete({ where: { id } });
    return true;
  }

  async findByUserId(userId: string) {
    return this.prisma.webhook.findMany({ where: { userId, isActive: true } });
  }

  async findDeliveries(webhookId: string, first = 20, after?: string) {
    const where: any = { webhookId };

    const [items, totalCount] = await Promise.all([
      this.prisma.webhookDelivery.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        take: first,
      }),
      this.prisma.webhookDelivery.count({ where }),
    ]);

    return {
      edges: items.map((d: any) => ({
        node: d,
        cursor: Buffer.from(d.id).toString('base64'),
      })),
      pageInfo: {
        hasNextPage: items.length === first,
        hasPreviousPage: false,
        startCursor: items.length > 0 ? Buffer.from(items[0].id).toString('base64') : null,
        endCursor: items.length > 0 ? Buffer.from(items[items.length - 1].id).toString('base64') : null,
      },
      totalCount,
    };
  }

  async deliverWebhook(eventType: string, payload: any) {
    const webhooks = await this.prisma.webhook.findMany({
      where: {
        isActive: true,
        events: { has: eventType },
      },
    });

    for (const webhook of webhooks) {
      // Fire-and-forget with retry — don't block other webhooks
      this.dispatchWithRetry(webhook, eventType, payload).catch(() => {});
    }
  }

  private readonly RETRY_DELAYS_MS = [1000, 30000, 300000]; // 1s, 30s, 5min

  private async dispatchWithRetry(webhook: any, eventType: string, payload: any, attempt = 0): Promise<void> {
    const success = await this.dispatchWebhook(webhook, eventType, payload);

    if (!success && attempt < this.RETRY_DELAYS_MS.length) {
      const delay = this.RETRY_DELAYS_MS[attempt];
      await new Promise((resolve) => setTimeout(resolve, delay));
      return this.dispatchWithRetry(webhook, eventType, payload, attempt + 1);
    }
  }

  private async dispatchWebhook(webhook: any, eventType: string, payload: any): Promise<boolean> {
    const body = JSON.stringify({
      event: eventType,
      timestamp: new Date().toISOString(),
      data: payload,
    });

    const signature = signWebhookPayload(body, webhook.secret);
    const deliveryId = uuid();
    const startTime = Date.now();

    try {
      const response = await fetch(webhook.url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-EventHub-Signature': `sha256=${signature}`,
          'X-EventHub-Event': eventType,
          'X-EventHub-Delivery': deliveryId,
          'X-EventHub-Timestamp': new Date().toISOString(),
        },
        body,
        signal: AbortSignal.timeout(10000),
      });

      const durationMs = Date.now() - startTime;
      const responseBody = await response.text();

      await this.prisma.webhookDelivery.create({
        data: {
          webhookId: webhook.id,
          eventType,
          payload,
          responseStatus: response.status,
          responseBody: responseBody.substring(0, 1000),
          durationMs,
          success: response.ok,
        },
      });

      if (response.ok) {
        await this.prisma.webhook.update({
          where: { id: webhook.id },
          data: { failureCount: 0, lastTriggered: new Date() },
        });
        return true;
      } else {
        await this.incrementFailureCount(webhook.id);
        return false;
      }
    } catch (error) {
      const durationMs = Date.now() - startTime;

      await this.prisma.webhookDelivery.create({
        data: {
          webhookId: webhook.id,
          eventType,
          payload,
          durationMs,
          success: false,
          responseBody: error instanceof Error ? error.message : 'Unknown error',
        },
      });

      await this.incrementFailureCount(webhook.id);
      return false;
    }
  }

  private async incrementFailureCount(webhookId: string) {
    const webhook = await this.prisma.webhook.update({
      where: { id: webhookId },
      data: { failureCount: { increment: 1 } },
    });

    // Circuit breaker: disable after 10 consecutive failures
    if (webhook.failureCount >= 10) {
      await this.prisma.webhook.update({
        where: { id: webhookId },
        data: { isActive: false },
      });
    }
  }

  async testWebhook(id: string, userId: string) {
    const webhook = await this.prisma.webhook.findFirst({ where: { id, userId } });
    if (!webhook) throw new NotFoundException('Webhook not found');

    const testPayload = {
      event: 'webhook.test',
      timestamp: new Date().toISOString(),
      data: { message: 'This is a test webhook delivery' },
    };

    const body = JSON.stringify(testPayload);
    const signature = signWebhookPayload(body, webhook.secret);
    const startTime = Date.now();

    try {
      const response = await fetch(webhook.url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-EventHub-Signature': `sha256=${signature}`,
          'X-EventHub-Event': 'webhook.test',
          'X-EventHub-Delivery': uuid(),
        },
        body,
        signal: AbortSignal.timeout(10000),
      });

      const durationMs = Date.now() - startTime;

      return this.prisma.webhookDelivery.create({
        data: {
          webhookId: webhook.id,
          eventType: 'webhook.test',
          payload: testPayload,
          responseStatus: response.status,
          durationMs,
          success: response.ok,
        },
      });
    } catch (error) {
      return this.prisma.webhookDelivery.create({
        data: {
          webhookId: webhook.id,
          eventType: 'webhook.test',
          payload: testPayload,
          durationMs: Date.now() - startTime,
          success: false,
          responseBody: error instanceof Error ? error.message : 'Unknown error',
        },
      });
    }
  }
}
