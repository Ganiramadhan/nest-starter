import { DynamicModule, Module } from '@nestjs/common';
import { createConfigModule } from './config/app-config.module';
import type { Env } from './config/env';
import { DatabaseModule } from './infrastructure/database/database.module';
import { RedisModule } from './infrastructure/redis/redis.module';

@Module({})
export class AppModule {
  static register(env: Env): DynamicModule {
    return {
      module: AppModule,
      imports: [
        createConfigModule(env),
        DatabaseModule.register(env),
        RedisModule,
      ],
    };
  }
}
