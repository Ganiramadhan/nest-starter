import { jest } from '@jest/globals';
import type { Redis } from 'ioredis';
import type { RedisFailureLogger } from '../../../../infrastructure/redis/redis-failure-logger';
import { Item } from '../../domain/item';
import { RedisItemCache } from './redis-item.cache';

describe('RedisItemCache', () => {
  const item = Item.create({
    id: 'item-1',
    name: 'Lamp',
    now: new Date('2030-01-01T00:00:00.000Z'),
  });
  const failures = { warn: jest.fn() };

  const cacheWith = (redis: object, ttlSeconds = 60) =>
    new RedisItemCache(
      redis as Redis,
      failures as unknown as RedisFailureLogger,
      ttlSeconds,
    );

  beforeEach(() => failures.warn.mockClear());

  it('restores what it stored, dates included', async () => {
    const store = new Map<string, string>();
    const cache = cacheWith({
      get: async (key: string) => store.get(key) ?? null,
      set: async (key: string, value: string) => void store.set(key, value),
    });

    await cache.set(item);

    await expect(cache.get('item-1')).resolves.toEqual(item);
  });

  it('never throws when Redis fails', async () => {
    const fail = async () => {
      throw new Error('Connection is closed.');
    };
    const cache = cacheWith({ get: fail, set: fail, del: fail });

    await expect(cache.get('item-1')).resolves.toBeUndefined();
    await expect(cache.set(item)).resolves.toBeUndefined();
    await expect(cache.delete('item-1')).resolves.toBeUndefined();
    expect(failures.warn).toHaveBeenCalledTimes(3);
  });

  it('treats an unreadable entry as a miss', async () => {
    const cache = cacheWith({ get: async () => '{broken' });

    await expect(cache.get('item-1')).resolves.toBeUndefined();
  });

  it('does not read or write when the TTL is 0', async () => {
    const redis = { get: jest.fn(), set: jest.fn() };
    const cache = cacheWith(redis, 0);

    await cache.set(item);
    await cache.get('item-1');

    expect(redis.get).not.toHaveBeenCalled();
    expect(redis.set).not.toHaveBeenCalled();
  });
});
