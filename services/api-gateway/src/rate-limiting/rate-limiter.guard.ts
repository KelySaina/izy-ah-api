import { Injectable, CanActivate, ExecutionContext, HttpException, HttpStatus } from '@nestjs/common';
import { GqlExecutionContext } from '@nestjs/graphql';
import Redis from 'ioredis';

@Injectable()
export class RateLimiterGuard implements CanActivate {
  private redis: Redis | null = null;

  constructor() {
    try {
      this.redis = new Redis(process.env.REDIS_URL || 'redis://localhost:6379');
    } catch {
      console.warn('Redis not available — rate limiting disabled');
    }
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    if (!this.redis) return true;

    const ctx = GqlExecutionContext.create(context);
    const { req } = ctx.getContext();

    const identifier = req?.headers?.['x-api-key'] || req?.ip || 'anonymous';
    const key = `ratelimit:${identifier}`;

    try {
      const current = await this.redis.incr(key);
      if (current === 1) {
        await this.redis.expire(key, 60); // 1 minute window
      }

      const limit = parseInt(process.env.RATE_LIMIT_FREE_QUERIES || '60', 10);
      if (current > limit) {
        throw new HttpException(
          {
            message: 'Rate limit exceeded',
            extensions: { code: 'RATE_LIMITED', statusCode: 429 },
          },
          HttpStatus.TOO_MANY_REQUESTS,
        );
      }
    } catch (error) {
      if (error instanceof HttpException) throw error;
      // If Redis fails, allow the request
    }

    return true;
  }
}
