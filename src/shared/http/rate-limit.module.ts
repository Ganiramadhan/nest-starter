import {
  DynamicModule,
  ExecutionContext,
  InjectionToken,
  Module,
} from '@nestjs/common';
import { APP_GUARD, Reflector } from '@nestjs/core';
import {
  seconds,
  ThrottlerGuard,
  ThrottlerModule,
  ThrottlerStorage,
} from '@nestjs/throttler';

export const AuthRateLimit = Reflector.createDecorator<true>({
  transform: () => true,
});

interface RateLimitOptions {
  /** 0 disables rate limiting. */
  max: number;
  authMax?: number;
  ttlSeconds: number;
  /** Defaults to per-instance memory. */
  storage?: {
    inject: InjectionToken[];
    useFactory: (...dependencies: any[]) => ThrottlerStorage;
  };
}

@Module({})
export class RateLimitModule {
  static register({
    max,
    authMax = max,
    ttlSeconds,
    storage,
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
        ThrottlerModule.forRootAsync({
          inject: storage?.inject ?? [],
          useFactory: (...dependencies: unknown[]) => ({
            throttlers: [{ ttl: seconds(ttlSeconds), limit }],
            skipIf: () => max === 0,
            errorMessage: 'Too many requests',
            storage: storage?.useFactory(...dependencies),
          }),
        }),
      ],
      providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }],
    };
  }
}
