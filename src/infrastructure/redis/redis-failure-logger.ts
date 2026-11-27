import { Injectable, Logger } from '@nestjs/common';
import { formatLog } from '../../shared/logging/format-log';

const WARNING_INTERVAL_MS = 30_000;

/** Warns at most once per interval, so an outage does not flood the log. */
@Injectable()
export class RedisFailureLogger {
  private readonly logger = new Logger('Redis');
  private lastWarningAt = 0;
  private suppressed = 0;

  warn(operation: string, error: unknown): void {
    const now = Date.now();
    if (now - this.lastWarningAt < WARNING_INTERVAL_MS) {
      this.suppressed += 1;
      return;
    }

    this.logger.warn(
      formatLog('redis_failure', {
        operation,
        reason: this.describe(error),
        suppressed: this.suppressed,
      }),
    );
    this.lastWarningAt = now;
    this.suppressed = 0;
  }

  private describe(error: unknown): string {
    if (!(error instanceof Error)) return String(error);
    // Connection errors can arrive with an empty message.
    return error.message || (error as NodeJS.ErrnoException).code || error.name;
  }
}
