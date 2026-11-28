import { ItemNotFoundError } from '../../domain/item.errors';
import type { ItemCache } from '../ports/item.cache';
import type { ItemRepository } from '../ports/item.repository';

export class DeleteItemUseCase {
  constructor(
    private readonly items: ItemRepository,
    private readonly cache: ItemCache,
  ) {}

  async execute(id: string): Promise<void> {
    if (!(await this.items.delete(id))) throw new ItemNotFoundError();
    await this.cache.delete(id);
  }
}
