import { Column, Entity, Index, PrimaryColumn, Unique } from 'typeorm';
import {
  ITEM_DESCRIPTION_MAX_LENGTH,
  ITEM_NAME_MAX_LENGTH,
} from '../../domain/item';

export const ITEM_NAME_CONSTRAINT = 'uq_items_name';

@Entity({ name: 'items' })
@Unique(ITEM_NAME_CONSTRAINT, ['name'])
@Index('idx_items_created_at_id', ['createdAt', 'id'])
export class ItemOrmEntity {
  @PrimaryColumn('uuid', { primaryKeyConstraintName: 'pk_items' })
  id: string;

  @Column({ type: 'varchar', length: ITEM_NAME_MAX_LENGTH })
  name: string;

  @Column({ type: 'varchar', length: ITEM_DESCRIPTION_MAX_LENGTH })
  description: string;

  @Column({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @Column({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
