import { QueryFailedError, Repository } from 'typeorm';
import type { Page, Pagination } from '../../../../shared/kernel/pagination';
import type { ItemRepository } from '../../application/ports/item.repository';
import type { Item } from '../../domain/item';
import { ItemNameTakenError } from '../../domain/item.errors';
import { toDomain, toOrm } from './item.mapper';
import { ITEM_NAME_CONSTRAINT, ItemOrmEntity } from './item.orm-entity';

const UNIQUE_VIOLATION = '23505';

export class TypeOrmItemRepository implements ItemRepository {
  constructor(private readonly rows: Repository<ItemOrmEntity>) {}

  async insert(item: Item): Promise<void> {
    await this.translateConflict(() => this.rows.insert(toOrm(item)));
  }

  // `update` instead of `save`: saving a row that was just deleted would insert
  // it again.
  async update(item: Item): Promise<boolean> {
    const { id, ...fields } = toOrm(item);
    const result = await this.translateConflict(() =>
      this.rows.update({ id }, fields),
    );
    return result.affected === 1;
  }

  async delete(id: string): Promise<boolean> {
    const result = await this.rows.delete({ id });
    return result.affected === 1;
  }

  async findById(id: string): Promise<Item | undefined> {
    const row = await this.rows.findOneBy({ id });
    return row ? toDomain(row) : undefined;
  }

  async findByName(name: string): Promise<Item | undefined> {
    const row = await this.rows.findOneBy({ name });
    return row ? toDomain(row) : undefined;
  }

  async findPage({ limit, offset }: Pagination): Promise<Page<Item>> {
    const [rows, total] = await this.rows.findAndCount({
      // The ID breaks ties, so pages never overlap.
      order: { createdAt: 'DESC', id: 'DESC' },
      take: limit,
      skip: offset,
    });
    return { items: rows.map(toDomain), total, limit, offset };
  }

  private async translateConflict<T>(write: () => Promise<T>): Promise<T> {
    try {
      return await write();
    } catch (error) {
      if (error instanceof QueryFailedError) {
        const { code, constraint } = error.driverError as {
          code?: string;
          constraint?: string;
        };
        if (code === UNIQUE_VIOLATION && constraint === ITEM_NAME_CONSTRAINT) {
          throw new ItemNameTakenError();
        }
      }
      throw error;
    }
  }
}
