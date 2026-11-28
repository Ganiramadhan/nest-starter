import { DynamicModule, ExecutionContext, Module } from '@nestjs/common';
import { APP_GUARD, Reflector } from '@nestjs/core';
import { seconds, ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';

/** Applies the stricter limit meant for guessable endpoints such as login. */
export const AuthRateLimit = Reflector.createDecorator<true>({
  transform: () => true,
});

export interface RateLimitOptions {
  /** 0 disables rate limiting. */
  max: number;
  /** Limit for routes marked with `AuthRateLimit`. */
  authMax?: number;
  ttlSeconds: number;
}

/**
 * Counters live in memory, so each instance enforces its own limit. Configure a
 * shared `storage` when running several instances.
 */
@Module({})
export class RateLimitModule {
  static register({
    max,
    authMax = max,
    ttlSeconds,
  }: RateLimitOptions): DynamicModule {
    const reflector = new Reflector();
    const limit = (context: ExecutionContext) =>
      reflector.getAllAndOverride(AuthRateLimit, [
        context.getHandler(),
        context.getClass(),
      ])
        ? authMax
        : max;

    return {
      module: RateLimitModule,
      imports: [
        ThrottlerModule.forRoot({
          throttlers: [{ ttl: seconds(ttlSeconds), limit }],
          skipIf: () => max === 0,
          errorMessage: 'Too many requests',
        }),
      ],
      providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }],
    };
  }
}
