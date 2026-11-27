import { jest } from '@jest/globals';
import { Logger } from '@nestjs/common';
import type { Redis } from 'ioredis';
import type { DataSource } from 'typeorm';
import { HealthService } from './health.service';

describe('HealthService', () => {
  const createService = (databaseUp: boolean, redisUp: boolean) => {
    const answer = (up: boolean) => () =>
      up ? Promise.resolve('OK') : Promise.reject(new Error('down'));
    return new HealthService(
      { query: answer(databaseUp) } as unknown as DataSource,
      { ping: answer(redisUp) } as unknown as Redis,
    );
  };

  beforeEach(() => {
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => {});
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it.each([
    [true, true, 'ok'],
    [true, false, 'degraded'],
    [false, true, 'unavailable'],
    [false, false, 'unavailable'],
  ])('database=%s redis=%s is %s', async (database, redis, status) => {
    await expect(
      createService(database, redis).checkReadiness(),
    ).resolves.toMatchObject({ status });
  });

  it('treats a dependency that never answers as down', async () => {
    jest.useFakeTimers();
    const service = new HealthService(
      { query: () => new Promise(() => {}) } as unknown as DataSource,
      { ping: () => Promise.resolve('PONG') } as unknown as Redis,
    );

    const report = service.checkReadiness();
    await jest.advanceTimersByTimeAsync(2_000);

    await expect(report).resolves.toEqual({
      status: 'unavailable',
      checks: { database: 'down', redis: 'up' },
    });
  });
});
