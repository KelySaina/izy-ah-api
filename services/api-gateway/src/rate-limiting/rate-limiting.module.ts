import { Module } from '@nestjs/common';
import { RateLimiterGuard } from './rate-limiter.guard';

@Module({
  providers: [RateLimiterGuard],
  exports: [RateLimiterGuard],
})
export class RateLimitingModule {}
