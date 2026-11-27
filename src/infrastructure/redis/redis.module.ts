import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Redis } from 'ioredis';
import type { AppConfig } from '../../config/app-config.module';
import { RedisFailureLogger } from './redis-failure-logger';
import { RedisLifecycle } from './redis.lifecycle';
import { REDIS_CLIENT } from './redis.tokens';

const COMMAND_TIMEOUT_MS = 1_000;

@Global()
@Module({
  providers: [
    RedisFailureLogger,
    {
      provide: REDIS_CLIENT,
      inject: [ConfigService, RedisFailureLogger],
      useFactory: (config: AppConfig, failures: RedisFailureLogger) => {
        // Commands fail fast during an outage instead of queueing. Keep
        // `lazyConnect` off: with the offline queue disabled, the command that
        // triggers a lazy connection would fail.
        const client = new Redis(config.get('REDIS_URL', { infer: true }), {
          enableOfflineQueue: false,
          maxRetriesPerRequest: 1,
          commandTimeout: COMMAND_TIMEOUT_MS,
          retryStrategy: (times) => Math.min(times * 250, 2_000),
        });
        // Without a listener, an "error" event would crash the process.
        client.on('error', (error: Error) =>
          failures.warn('connection', error),
        );
        return client;
      },
    },
    RedisLifecycle,
  ],
  exports: [REDIS_CLIENT, RedisFailureLogger],
})
export class RedisModule {}
