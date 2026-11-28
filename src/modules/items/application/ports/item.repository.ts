import type { Page, Pagination } from '../../../../shared/kernel/pagination';
import type { Item } from '../../domain/item';

export interface ItemRepository {
  /** @throws ItemNameTakenError when another item already has the name. */
  insert(item: Item): Promise<void>;
  /**
   * Returns false when the item no longer exists.
   * @throws ItemNameTakenError when another item already has the name.
   */
  update(item: Item): Promise<boolean>;
  /** Returns false when there was nothing to delete. */
  delete(id: string): Promise<boolean>;
  findById(id: string): Promise<Item | undefined>;
  findByName(name: string): Promise<Item | undefined>;
  /** Newest first. */
  findPage(pagination: Pagination): Promise<Page<Item>>;
}

export const ITEM_REPOSITORY = Symbol('ITEM_REPOSITORY');
