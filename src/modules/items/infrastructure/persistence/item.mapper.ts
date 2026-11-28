import { Item } from '../../domain/item';
import { ItemOrmEntity } from './item.orm-entity';

export function toDomain(row: ItemOrmEntity): Item {
  return Item.restore({
    id: row.id,
    name: row.name,
    description: row.description,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  });
}

export function toOrm(item: Item): ItemOrmEntity {
  return Object.assign(new ItemOrmEntity(), item.toSnapshot());
}
