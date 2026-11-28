import type { Redis } from 'ioredis';
import type { RedisFailureLogger } from '../../../../infrastructure/redis/redis-failure-logger';
import type { ItemCache } from '../../application/ports/item.cache';
import { Item, ItemSnapshot } from '../../domain/item';

type StoredItem = Omit<ItemSnapshot, 'createdAt' | 'updatedAt'> & {
  createdAt: string;
  updatedAt: string;
};

const keyOf = (id: string) => `items:${id}`;

/**
 * Cache-aside storage for single items. A failed invalidation, or a read that
 * races a write, can leave a stale entry until the TTL expires.
 */
export class RedisItemCache implements ItemCache {
  constructor(
    private readonly redis: Redis,
    private readonly failures: RedisFailureLogger,
    /** 0 disables the cache. */
    private readonly ttlSeconds: number,
  ) {}

  async get(id: string): Promise<Item | undefined> {
    if (this.ttlSeconds === 0) return undefined;

    return this.ignoreFailure('item_cache_get', async () => {
      const value = await this.redis.get(keyOf(id));
      if (value === null) return undefined;

      const stored = JSON.parse(value) as StoredItem;
      return Item.restore({
        ...stored,
        createdAt: new Date(stored.createdAt),
        updatedAt: new Date(stored.updatedAt),
      });
    });
  }

  async set(item: Item): Promise<void> {
    if (this.ttlSeconds === 0) return;

    await this.ignoreFailure('item_cache_set', () =>
      this.redis.set(
        keyOf(item.id),
        JSON.stringify(item.toSnapshot()),
        'EX',
        this.ttlSeconds,
      ),
    );
  }

  async delete(id: string): Promise<void> {
    await this.ignoreFailure('item_cache_delete', () =>
      this.redis.del(keyOf(id)),
    );
  }

  private async ignoreFailure<T>(
    operation: string,
    run: () => Promise<T>,
  ): Promise<T | undefined> {
    try {
      return await run();
    } catch (error) {
      this.failures.warn(operation, error);
      return undefined;
    }
  }
}
