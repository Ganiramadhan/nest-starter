import { jest } from '@jest/globals';
import { Logger } from '@nestjs/common';
import { RedisFailureLogger } from './redis-failure-logger';

describe('RedisFailureLogger', () => {
  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it('limits repeated warnings and reports how many were dropped', () => {
    jest.useFakeTimers({ now: 1_000_000 });
    const warn = jest
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation(() => {});
    const failures = new RedisFailureLogger();

    failures.warn('connection', new Error('refused'));
    failures.warn('connection', new Error('refused'));
    failures.warn('connection', new Error('refused'));
    jest.advanceTimersByTime(30_000);
    failures.warn('get', new Error('closed'));

    expect(warn.mock.calls.map(([line]) => line as string)).toEqual([
      'redis_failure operation=connection reason=refused suppressed=0',
      'redis_failure operation=get reason=closed suppressed=2',
    ]);
  });
});
