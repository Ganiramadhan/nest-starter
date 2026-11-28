import type { Page, Pagination } from '../../../../shared/kernel/pagination';
import type { Item } from '../../domain/item';
import type { ItemRepository } from '../ports/item.repository';

export class ListItemsUseCase {
  constructor(private readonly items: ItemRepository) {}

  execute(pagination: Pagination): Promise<Page<Item>> {
    return this.items.findPage(pagination);
  }
}
