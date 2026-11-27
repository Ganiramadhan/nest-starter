import { Logger } from '@nestjs/common';
import type { Logger as TypeOrmLogger } from 'typeorm';
import { formatLog } from '../../shared/logging/format-log';

const MAX_QUERY_LENGTH = 1_000;

function singleLine(query: string): string {
  const line = query.replace(/\s+/g, ' ').trim();
  return line.length > MAX_QUERY_LENGTH
    ? `${line.slice(0, MAX_QUERY_LENGTH)}...`
    : line;
}

/**
 * Logs SQL text only, never the bound parameters, which may hold personal data
 * or secrets.
 */
export class TypeOrmQueryLogger implements TypeOrmLogger {
  private readonly logger = new Logger('Database');

  constructor(private readonly logAllQueries = false) {}

  logQuery(query: string): void {
    if (!this.logAllQueries) return;
    this.logger.log(formatLog('query', { sql: singleLine(query) }));
  }

  logQuerySlow(time: number, query: string): void {
    this.logger.warn(
      formatLog('slow_query', {
        duration: `${Math.round(time)}ms`,
        sql: singleLine(query),
      }),
    );
  }

  logQueryError(error: string | Error, query: string): void {
    const code = (error as { code?: string }).code ?? 'unknown';
    // PostgreSQL "data exception" messages (class 22) quote the rejected value.
    const reason = code.startsWith('22')
      ? 'data exception'
      : error instanceof Error
        ? error.message
        : error;
    this.logger.warn(
      formatLog('query_failed', { code, reason, sql: singleLine(query) }),
    );
  }

  logSchemaBuild(message: string): void {
    this.logger.log(message);
  }

  logMigration(message: string): void {
    this.logger.log(message);
  }

  log(level: 'log' | 'info' | 'warn', message: unknown): void {
    if (level === 'warn') this.logger.warn(String(message));
    else this.logger.debug(String(message));
  }
}
