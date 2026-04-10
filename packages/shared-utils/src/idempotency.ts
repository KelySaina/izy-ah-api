import { Injectable, NestInterceptor, ExecutionContext, CallHandler, ConflictException } from '@nestjs/common';
import { GqlExecutionContext } from '@nestjs/graphql';
import { Observable, of } from 'rxjs';
import { tap } from 'rxjs/operators';

/**
 * In-memory idempotency store for development.
 * In production, use Redis with TTL.
 */
const idempotencyStore = new Map<string, { result: any; timestamp: number }>();
const IDEMPOTENCY_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

@Injectable()
export class IdempotencyInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const ctx = GqlExecutionContext.create(context);
    const { req } = ctx.getContext();
    const idempotencyKey = req?.headers?.['x-idempotency-key'] || req?.headers?.['idempotency-key'];

    if (!idempotencyKey) {
      return next.handle();
    }

    // Clean expired entries periodically
    this.cleanExpired();

    const existing = idempotencyStore.get(idempotencyKey);
    if (existing && Date.now() - existing.timestamp < IDEMPOTENCY_TTL_MS) {
      return of(existing.result);
    }

    return next.handle().pipe(
      tap((result) => {
        idempotencyStore.set(idempotencyKey, { result, timestamp: Date.now() });
      }),
    );
  }

  private cleanExpired() {
    const now = Date.now();
    for (const [key, value] of idempotencyStore) {
      if (now - value.timestamp > IDEMPOTENCY_TTL_MS) {
        idempotencyStore.delete(key);
      }
    }
  }
}
