import {
  Inject,
  Injectable,
  Logger,
  OnApplicationShutdown,
  OnModuleInit,
} from '@nestjs/common';
import type { Redis } from 'ioredis';
import { formatLog } from '../../shared/logging/format-log';
import { RedisFailureLogger } from './redis-failure-logger';
import { REDIS_CLIENT } from './redis.tokens';

const READY_TIMEOUT_MS = 2_000;

@Injectable()
export class RedisLifecycle implements OnModuleInit, OnApplicationShutdown {
  private readonly logger = new Logger('Redis');

  constructor(
    @Inject(REDIS_CLIENT) private readonly redis: Redis,
    private readonly failures: RedisFailureLogger,
  ) {}

  // Commands are rejected until the connection is ready, so wait for it before
  // serving requests. An unavailable Redis must not block startup.
  async onModuleInit(): Promise<void> {
    await this.waitUntilReady();

    if (this.redis.status === 'ready') {
      this.logger.log(formatLog('redis_status', { status: 'connected' }));
    } else {
      this.logger.warn(formatLog('redis_status', { status: 'unavailable' }));
    }
  }

  private async waitUntilReady(): Promise<void> {
    if (this.redis.status === 'ready') return;

    await new Promise<void>((resolve) => {
      const done = () => {
        clearTimeout(timeout);
        this.redis.off('ready', done);
        this.redis.off('error', done);
        resolve();
      };
      const timeout = setTimeout(done, READY_TIMEOUT_MS);
      this.redis.once('ready', done);
      this.redis.once('error', done);
    });
  }

  async onApplicationShutdown(): Promise<void> {
    if (this.redis.status === 'end') return;

    if (this.redis.status !== 'ready') {
      this.redis.disconnect();
      return;
    }

    try {
      await this.redis.quit();
    } catch (error) {
      this.failures.warn('shutdown', error);
      this.redis.disconnect();
    }
  }
}
