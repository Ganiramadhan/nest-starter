import { Column, Entity, Index, PrimaryColumn, Unique } from 'typeorm';
import type { Role } from '../../../../shared/kernel/role';
import { EMAIL_MAX_LENGTH, USER_NAME_MAX_LENGTH } from '../../domain/user';

export const USER_EMAIL_CONSTRAINT = 'uq_users_email';

@Entity({ name: 'users' })
@Unique(USER_EMAIL_CONSTRAINT, ['email'])
@Index('idx_users_created_at_id', ['createdAt', 'id'])
export class UserOrmEntity {
  @PrimaryColumn('uuid', { primaryKeyConstraintName: 'pk_users' })
  id: string;

  @Column({ type: 'varchar', length: EMAIL_MAX_LENGTH })
  email: string;

  @Column({ type: 'varchar', length: USER_NAME_MAX_LENGTH })
  name: string;

  @Column({ name: 'password_hash', type: 'varchar', length: 255 })
  passwordHash: string;

  @Column({ type: 'varchar', length: 20 })
  role: Role;

  @Column({ name: 'is_active', type: 'boolean' })
  isActive: boolean;

  @Column({ name: 'token_version', type: 'integer' })
  tokenVersion: number;

  @Column({ type: 'integer' })
  revision: number;

  @Column({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @Column({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
