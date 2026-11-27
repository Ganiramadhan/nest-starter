import { DynamicModule, Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { seconds, ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';

export interface RateLimitOptions {
  /** 0 disables rate limiting. */
  max: number;
  ttlSeconds: number;
}

/**
 * Counters live in memory, so each instance enforces its own limit. Configure a
 * shared `storage` when running several instances.
 */
@Module({})
export class RateLimitModule {
  static register({ max, ttlSeconds }: RateLimitOptions): DynamicModule {
    return {
      module: RateLimitModule,
      imports: [
        ThrottlerModule.forRoot({
          throttlers: [{ ttl: seconds(ttlSeconds), limit: max }],
          skipIf: () => max === 0,
          errorMessage: 'Too many requests',
        }),
      ],
      providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }],
    };
  }
}
