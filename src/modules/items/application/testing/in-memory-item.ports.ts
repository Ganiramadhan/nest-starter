import type { Page, Pagination } from '../../../../shared/kernel/pagination';
import type { Item } from '../../domain/item';
import { ItemNameTakenError } from '../../domain/item.errors';
import type { ItemCache } from '../ports/item.cache';
import type { ItemRepository } from '../ports/item.repository';

export class InMemoryItemRepository implements ItemRepository {
  readonly rows = new Map<string, Item>();

  async insert(item: Item): Promise<void> {
    this.assertNameIsFree(item);
    this.rows.set(item.id, item);
  }

  async update(item: Item): Promise<boolean> {
    if (!this.rows.has(item.id)) return false;
    this.assertNameIsFree(item);
    this.rows.set(item.id, item);
    return true;
  }

  async delete(id: string): Promise<boolean> {
    return this.rows.delete(id);
  }

  async findById(id: string): Promise<Item | undefined> {
    return this.rows.get(id);
  }

  async findByName(name: string): Promise<Item | undefined> {
    return [...this.rows.values()].find((item) => item.name === name);
  }

  async findPage({ limit, offset }: Pagination): Promise<Page<Item>> {
    const all = [...this.rows.values()].reverse();
    return {
      items: all.slice(offset, offset + limit),
      total: all.length,
      limit,
      offset,
    };
  }

  // The same rule the database constraint enforces.
  private assertNameIsFree(item: Item): void {
    for (const other of this.rows.values()) {
      if (other.id !== item.id && other.name === item.name) {
        throw new ItemNameTakenError();
      }
    }
  }
}

export class InMemoryItemCache implements ItemCache {
  readonly entries = new Map<string, Item>();

  async get(id: string): Promise<Item | undefined> {
    return this.entries.get(id);
  }

  async set(item: Item): Promise<void> {
    this.entries.set(item.id, item);
  }

  async delete(id: string): Promise<void> {
    this.entries.delete(id);
  }
}
