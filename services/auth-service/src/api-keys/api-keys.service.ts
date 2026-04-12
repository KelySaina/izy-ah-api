import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { NatsService } from '../nats/nats.service';
import { generateApiKey, hashApiKey } from '@eventhub/shared-utils';
import { v4 as uuid } from 'uuid';

@Injectable()
export class ApiKeysService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly nats: NatsService,
  ) {}

  async createApiKey(userId: string, name: string, scopes: string[], expiresInDays?: number) {
    const { raw, hash, prefix } = generateApiKey();

    const apiKey = await this.prisma.apiKey.create({
      data: {
        userId,
        name,
        keyHash: hash,
        keyPrefix: prefix,
        scopes,
        expiresAt: expiresInDays
          ? new Date(Date.now() + expiresInDays * 24 * 60 * 60 * 1000)
          : null,
      },
    });

    await this.nats.publish('apikey.created', {
      id: uuid(),
      type: 'apikey.created',
      source: 'auth-service',
      timestamp: new Date().toISOString(),
      correlationId: uuid(),
      data: { apiKeyId: apiKey.id, userId, scopes },
    }).catch((err) => {
      console.warn('Failed to publish apikey.created event:', err.message);
    });

    return {
      apiKey: {
        ...apiKey,
        prefix: apiKey.keyPrefix,
      },
      secret: raw,
    };
  }

  async revokeApiKey(userId: string, apiKeyId: string) {
    const apiKey = await this.prisma.apiKey.findFirst({
      where: { id: apiKeyId, userId },
    });
    if (!apiKey) throw new Error('API key not found');

    await this.prisma.apiKey.update({
      where: { id: apiKeyId },
      data: { isActive: false },
    });

    return true;
  }

  async findByUserId(userId: string) {
    return this.prisma.apiKey.findMany({
      where: { userId, isActive: true },
    });
  }

  async verifyApiKey(rawKey: string) {
    const hash = hashApiKey(rawKey);
    const apiKey = await this.prisma.apiKey.findFirst({
      where: { keyHash: hash, isActive: true },
    });

    if (!apiKey) return null;
    if (apiKey.expiresAt && apiKey.expiresAt < new Date()) return null;

    // Update last used
    await this.prisma.apiKey.update({
      where: { id: apiKey.id },
      data: { lastUsedAt: new Date() },
    });

    return apiKey;
  }
}
