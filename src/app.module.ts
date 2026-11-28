import { DynamicModule, Module } from '@nestjs/common';
import type { Redis } from 'ioredis';
import { createConfigModule } from './config/app-config.module';
import type { Env } from './config/env';
import { DatabaseModule } from './infrastructure/database/database.module';
import { RedisFailureLogger } from './infrastructure/redis/redis-failure-logger';
import { RedisThrottlerStorage } from './infrastructure/redis/redis-throttler.storage';
import { RedisModule } from './infrastructure/redis/redis.module';
import { REDIS_CLIENT } from './infrastructure/redis/redis.tokens';
import { SystemModule } from './infrastructure/system/system.module';
import { AuthModule } from './modules/auth';
import { HealthModule } from './modules/health';
import { UsersModule } from './modules/users';
import { RateLimitModule } from './shared/http/rate-limit.module';

@Module({})
export class AppModule {
  static register(env: Env): DynamicModule {
    return {
      module: AppModule,
      imports: [
        createConfigModule(env),
        RateLimitModule.register({
          max: env.RATE_LIMIT_MAX,
          authMax: env.AUTH_RATE_LIMIT_MAX,
          ttlSeconds: env.RATE_LIMIT_TTL_SECONDS,
          storage: {
            inject: [REDIS_CLIENT, RedisFailureLogger],
            useFactory: (redis: Redis, failures: RedisFailureLogger) =>
              new RedisThrottlerStorage(redis, failures),
          },
        }),
        DatabaseModule.register(env),
        RedisModule,
        SystemModule,
        HealthModule,
        UsersModule,
        AuthModule,
      ],
    };
  }
}
