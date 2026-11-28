import type { Item } from '../../domain/item';

/**
 * A best-effort cache. Implementations must not throw: when the cache is
 * unavailable, `get` returns undefined and the writes do nothing.
 */
export interface ItemCache {
  get(id: string): Promise<Item | undefined>;
  set(item: Item): Promise<void>;
  delete(id: string): Promise<void>;
}

export const ITEM_CACHE = Symbol('ITEM_CACHE');
