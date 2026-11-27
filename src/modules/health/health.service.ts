import { Inject, Injectable, Logger } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import type { Redis } from 'ioredis';
import { DataSource } from 'typeorm';
import { REDIS_CLIENT } from '../../infrastructure/redis/redis.tokens';
import { formatLog } from '../../shared/logging/format-log';

const CHECK_TIMEOUT_MS = 2_000;

export type DependencyStatus = 'up' | 'down';

export interface ReadinessReport {
  /** `degraded`: Redis is down. `unavailable`: PostgreSQL is down. */
  status: 'ok' | 'degraded' | 'unavailable';
  checks: { database: DependencyStatus; redis: DependencyStatus };
}

@Injectable()
export class HealthService {
  private readonly logger = new Logger('Health');

  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    @Inject(REDIS_CLIENT) private readonly redis: Redis,
  ) {}

  async checkReadiness(): Promise<ReadinessReport> {
    const [database, redis] = await Promise.all([
      this.probe(() => this.dataSource.query('SELECT 1')),
      this.probe(() => this.redis.ping()),
    ]);
    const checks = { database, redis };

    if (database === 'down') {
      this.logger.warn(formatLog('health_check_failed', checks));
      return { status: 'unavailable', checks };
    }
    return { status: redis === 'up' ? 'ok' : 'degraded', checks };
  }

  private async probe(run: () => Promise<unknown>): Promise<DependencyStatus> {
    let timeout: NodeJS.Timeout | undefined;
    try {
      await Promise.race([
        run(),
        new Promise((_, reject) => {
          timeout = setTimeout(
            () => reject(new Error('Health check timed out')),
            CHECK_TIMEOUT_MS,
          );
        }),
      ]);
      return 'up';
    } catch {
      return 'down';
    } finally {
      clearTimeout(timeout);
    }
  }
}
