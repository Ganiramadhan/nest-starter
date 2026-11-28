import { jest } from '@jest/globals';
import { Logger } from '@nestjs/common';
import type { PurgeExpiredSessionsUseCase } from '../../application/use-cases/purge-expired-sessions.use-case';
import { SessionCleanupJob } from './session-cleanup.job';

describe('SessionCleanupJob', () => {
  const HOUR = 3_600_000;

  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  const start = (execute: () => Promise<number>) => {
    const job = new SessionCleanupJob({
      execute,
    } as PurgeExpiredSessionsUseCase);
    job.onApplicationBootstrap();
    return job;
  };

  it('runs every hour until it is stopped', async () => {
    const execute = jest.fn(async () => 0);
    const job = start(execute);

    await jest.advanceTimersByTimeAsync(2 * HOUR);
    await job.onModuleDestroy();
    await jest.advanceTimersByTimeAsync(2 * HOUR);

    expect(execute).toHaveBeenCalledTimes(2);
  });

  it('waits for a running cleanup before it stops', async () => {
    let finish!: (removed: number) => void;
    const job = start(
      () => new Promise<number>((resolve) => (finish = resolve)),
    );
    await jest.advanceTimersByTimeAsync(HOUR);
    let stopped = false;

    const stopping = job.onModuleDestroy().then(() => (stopped = true));
    await jest.advanceTimersByTimeAsync(0);
    expect(stopped).toBe(false);

    finish(0);
    await stopping;
    expect(stopped).toBe(true);
  });

  it('logs a failure instead of crashing', async () => {
    const warn = jest
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation(() => {});
    const job = start(async () => {
      throw new Error('database is down');
    });

    await jest.advanceTimersByTimeAsync(HOUR);
    await job.onModuleDestroy();

    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining('sessions_purge_failed'),
    );
  });
});
