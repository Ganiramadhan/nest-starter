import { User } from '../../domain/user';
import { UserOrmEntity } from './user.orm-entity';

export function toDomain(row: UserOrmEntity): User {
  return User.restore({
    id: row.id,
    email: row.email,
    name: row.name,
    passwordHash: row.passwordHash,
    role: row.role,
    isActive: row.isActive,
    tokenVersion: row.tokenVersion,
    revision: row.revision,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  });
}

export function toOrm(user: User): UserOrmEntity {
  return Object.assign(new UserOrmEntity(), user.toSnapshot());
}
