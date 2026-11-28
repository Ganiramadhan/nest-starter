import type { Clock } from '../../../../shared/kernel/clock';
import type { Item, ItemChanges } from '../../domain/item';
import {
  ItemNameTakenError,
  ItemNotFoundError,
} from '../../domain/item.errors';
import type { ItemCache } from '../ports/item.cache';
import type { ItemRepository } from '../ports/item.repository';

export class UpdateItemUseCase {
  constructor(
    private readonly items: ItemRepository,
    private readonly cache: ItemCache,
    private readonly clock: Clock,
  ) {}

  async execute(id: string, changes: ItemChanges): Promise<Item> {
    const current = await this.items.findById(id);
    if (!current) throw new ItemNotFoundError();

    const updated = current.update(changes, this.clock.now());
    if (updated.name !== current.name) {
      const owner = await this.items.findByName(updated.name);
      if (owner && owner.id !== id) throw new ItemNameTakenError();
    }

    if (!(await this.items.update(updated))) throw new ItemNotFoundError();
    await this.cache.delete(id);
    return updated;
  }
}
