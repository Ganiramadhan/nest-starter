import type { Item } from '../../domain/item';
import { ItemNotFoundError } from '../../domain/item.errors';
import type { ItemCache } from '../ports/item.cache';
import type { ItemRepository } from '../ports/item.repository';

export class GetItemUseCase {
  constructor(
    private readonly items: ItemRepository,
    private readonly cache: ItemCache,
  ) {}

  async execute(id: string): Promise<Item> {
    const cached = await this.cache.get(id);
    if (cached) return cached;

    const item = await this.items.findById(id);
    if (!item) throw new ItemNotFoundError();

    await this.cache.set(item);
    return item;
  }
}
