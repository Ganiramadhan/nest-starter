import { ConsoleLogger, LogLevel } from '@nestjs/common';
import { getRequestId } from './request-context';

// Ordered from the most to the least severe.
const LEVELS: LogLevel[] = [
  'fatal',
  'error',
  'warn',
  'log',
  'debug',
  'verbose',
];

// Nest's wiring messages are only useful while debugging.
const DEBUG_ONLY_CONTEXTS = new Set([
  'InstanceLoader',
  'RoutesResolver',
  'RouterExplorer',
]);

export interface AppLoggerOptions {
  level: LogLevel;
  format: 'text' | 'json';
  colors: boolean;
}

/** Nest's console logger, with the current request ID added to every entry. */
export class AppLogger extends ConsoleLogger {
  private readonly debugEnabled: boolean;

  constructor({ level, format, colors }: AppLoggerOptions) {
    const json = format === 'json';
    super({
      logLevels: LEVELS.slice(0, LEVELS.indexOf(level) + 1),
      json,
      colors: !json && colors,
    });
    this.debugEnabled = level === 'debug' || level === 'verbose';
  }

  override log(message: unknown, ...optionalParams: unknown[]): void {
    const context = optionalParams.at(-1);
    if (
      !this.debugEnabled &&
      typeof context === 'string' &&
      DEBUG_ONLY_CONTEXTS.has(context)
    ) {
      return;
    }
    super.log(message, ...(optionalParams as string[]));
  }

  protected override getJsonLogObject(
    ...args: Parameters<ConsoleLogger['getJsonLogObject']>
  ) {
    const entry = super.getJsonLogObject(...args);
    const requestId = getRequestId();
    if (requestId) entry.requestId = requestId;
    return entry;
  }

  protected override formatMessage(
    ...args: Parameters<ConsoleLogger['formatMessage']>
  ): string {
    const line = super.formatMessage(...args);
    const requestId = getRequestId();
    if (!requestId) return line;
    return `${line.replace(/\n$/, '')} requestId=${requestId}\n`;
  }
}
