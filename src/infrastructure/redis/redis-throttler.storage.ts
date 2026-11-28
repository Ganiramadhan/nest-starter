import { ThrottlerStorage, ThrottlerStorageService } from '@nestjs/throttler';
import type { Redis } from 'ioredis';
import type { RedisFailureLogger } from './redis-failure-logger';

type Record = Awaited<ReturnType<ThrottlerStorage['increment']>>;

// Atomic across instances. Times are in milliseconds.
const INCREMENT = `
local blocked = redis.call('PTTL', KEYS[2])
if blocked > 0 then
  return { tonumber(ARGV[2]) + 1, blocked, 1, blocked }
end
local hits = redis.call('INCR', KEYS[1])
local ttl = redis.call('PTTL', KEYS[1])
if ttl < 0 then
  redis.call('PEXPIRE', KEYS[1], ARGV[1])
  ttl = tonumber(ARGV[1])
end
if hits > tonumber(ARGV[2]) then
  redis.call('SET', KEYS[2], '1', 'PX', ARGV[3])
  redis.call('DEL', KEYS[1])
  return { hits, ttl, 1, tonumber(ARGV[3]) }
end
return { hits, ttl, 0, 0 }
`;

const toSeconds = (milliseconds: number) => Math.ceil(milliseconds / 1_000);

/** Falls back to per-instance memory while Redis is down. */
export class RedisThrottlerStorage implements ThrottlerStorage {
  private readonly fallback = new ThrottlerStorageService();

  constructor(
    private readonly redis: Redis,
    private readonly failures: RedisFailureLogger,
  ) {}

  async increment(
    key: string,
    ttl: number,
    limit: number,
    blockDuration: number,
    throttlerName: string,
  ): Promise<Record> {
    // Braces: same Redis Cluster slot.
    const base = `ratelimit:{${throttlerName}:${key}}`;
    try {
      const [totalHits, expiresIn, blocked, blockedFor] =
        (await this.redis.eval(
          INCREMENT,
          2,
          `${base}:hits`,
          `${base}:blocked`,
          ttl,
          limit,
          blockDuration,
        )) as [number, number, number, number];

      return {
        totalHits,
        timeToExpire: toSeconds(expiresIn),
        isBlocked: blocked === 1,
        timeToBlockExpire: toSeconds(blockedFor),
      };
    } catch (error) {
      this.failures.warn('rate_limit', error);
      return this.fallback.increment(
        key,
        ttl,
        limit,
        blockDuration,
        throttlerName,
      );
    }
  }
}
