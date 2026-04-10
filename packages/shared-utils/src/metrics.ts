import { Injectable, NestMiddleware } from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';

/**
 * Prometheus metrics middleware.
 * Exposes /metrics endpoint with basic HTTP and business metrics.
 */

const metrics = {
  httpRequestsTotal: new Map<string, number>(),
  httpRequestDuration: new Map<string, number[]>(),
  activeSubscriptions: 0,
  natsPublished: 0,
  natsConsumed: 0,
};

export function recordHttpRequest(method: string, route: string, statusCode: number, durationMs: number) {
  const key = `${method}:${route}:${statusCode}`;
  metrics.httpRequestsTotal.set(key, (metrics.httpRequestsTotal.get(key) || 0) + 1);

  const durKey = `${method}:${route}`;
  if (!metrics.httpRequestDuration.has(durKey)) {
    metrics.httpRequestDuration.set(durKey, []);
  }
  metrics.httpRequestDuration.get(durKey)!.push(durationMs);
}

export function incrementNatsPublished() { metrics.natsPublished++; }
export function incrementNatsConsumed() { metrics.natsConsumed++; }
export function setActiveSubscriptions(count: number) { metrics.activeSubscriptions = count; }

export function formatMetrics(): string {
  const lines: string[] = [];

  lines.push('# HELP http_requests_total Total HTTP requests');
  lines.push('# TYPE http_requests_total counter');
  for (const [key, count] of metrics.httpRequestsTotal) {
    const [method, route, status] = key.split(':');
    lines.push(`http_requests_total{method="${method}",route="${route}",status="${status}"} ${count}`);
  }

  lines.push('# HELP nats_messages_published_total Total NATS messages published');
  lines.push('# TYPE nats_messages_published_total counter');
  lines.push(`nats_messages_published_total ${metrics.natsPublished}`);

  lines.push('# HELP nats_messages_consumed_total Total NATS messages consumed');
  lines.push('# TYPE nats_messages_consumed_total counter');
  lines.push(`nats_messages_consumed_total ${metrics.natsConsumed}`);

  lines.push('# HELP active_subscriptions Active GraphQL subscriptions');
  lines.push('# TYPE active_subscriptions gauge');
  lines.push(`active_subscriptions ${metrics.activeSubscriptions}`);

  return lines.join('\n');
}

@Injectable()
export class MetricsMiddleware implements NestMiddleware {
  use(req: Request, res: Response, next: NextFunction) {
    const start = Date.now();
    res.on('finish', () => {
      recordHttpRequest(req.method, req.path, res.statusCode, Date.now() - start);
    });
    next();
  }
}
