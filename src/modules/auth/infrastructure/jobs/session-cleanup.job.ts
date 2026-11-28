import {
  Logger,
  OnApplicationBootstrap,
  OnModuleDestroy,
} from '@nestjs/common';
import { formatLog } from '../../../../shared/logging/format-log';
import type { PurgeExpiredSessionsUseCase } from '../../application/use-cases/purge-expired-sessions.use-case';

const INTERVAL_MS = 3_600_000;

/** Safe to run in every instance. */
export class SessionCleanupJob
  implements OnApplicationBootstrap, OnModuleDestroy
{
  private readonly logger = new Logger('SessionCleanup');
  private timer?: NodeJS.Timeout;
  private running: Promise<void> = Promise.resolve();

  constructor(private readonly purge: PurgeExpiredSessionsUseCase) {}

  onApplicationBootstrap(): void {
    this.timer = setInterval(() => {
      this.running = this.run();
    }, INTERVAL_MS);
    this.timer.unref();
  }

  // Runs before TypeORM closes its connection.
  async onModuleDestroy(): Promise<void> {
    clearInterval(this.timer);
    await this.running;
  }

  private async run(): Promise<void> {
    try {
      const removed = await this.purge.execute();
      if (removed > 0) {
        this.logger.log(formatLog('sessions_purged', { removed }));
      }
    } catch (error) {
      this.logger.warn(
        formatLog('sessions_purge_failed', {
          reason: error instanceof Error ? error.message : String(error),
        }),
      );
    }
  }
}
