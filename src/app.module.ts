import { DynamicModule, Module } from '@nestjs/common';
import { createConfigModule } from './config/app-config.module';
import type { Env } from './config/env';
import { DatabaseModule } from './infrastructure/database/database.module';
import { RedisModule } from './infrastructure/redis/redis.module';
import { SystemModule } from './infrastructure/system/system.module';
import { AuthModule } from './modules/auth';
import { HealthModule } from './modules/health';
import { ItemsModule } from './modules/items';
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
        }),
        DatabaseModule.register(env),
        RedisModule,
        SystemModule,
        HealthModule,
        UsersModule,
        AuthModule,
        ItemsModule,
      ],
    };
  }
}
