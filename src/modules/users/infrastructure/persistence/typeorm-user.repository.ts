import { Repository } from 'typeorm';
import {
  isConstraintViolation,
  PostgresErrorCode,
} from '../../../../infrastructure/database/postgres-errors';
import type { TransactionManager } from '../../../../infrastructure/database/transaction-manager';
import type { Page, Pagination } from '../../../../shared/kernel/pagination';
import type { UserRepository } from '../../application/ports/user.repository';
import type { User } from '../../domain/user';
import { EmailTakenError } from '../../domain/user.errors';
import { toDomain, toOrm } from './user.mapper';
import { USER_EMAIL_CONSTRAINT, UserOrmEntity } from './user.orm-entity';

export class TypeOrmUserRepository implements UserRepository {
  constructor(private readonly database: TransactionManager) {}

  private get rows(): Repository<UserOrmEntity> {
    return this.database.repository(UserOrmEntity);
  }

  async insert(user: User): Promise<void> {
    await this.translateConflict(() => this.rows.insert(toOrm(user)));
  }

  // Optimistic lock: stops a stale write, e.g. reactivating a user.
  async update(user: User): Promise<boolean> {
    const { id, revision, ...fields } = toOrm(user);
    const result = await this.translateConflict(() =>
      this.rows.update({ id, revision }, { ...fields, revision: revision + 1 }),
    );
    return result.affected === 1;
  }

  async delete(id: string): Promise<boolean> {
    const result = await this.rows.delete({ id });
    return result.affected === 1;
  }

  async findById(id: string): Promise<User | undefined> {
    const row = await this.rows.findOneBy({ id });
    return row ? toDomain(row) : undefined;
  }

  // `FOR KEY SHARE` blocks deletion but not ordinary updates.
  async findByIdAndHold(id: string): Promise<User | undefined> {
    const row = await this.rows.findOne({
      where: { id },
      lock: { mode: 'for_key_share' },
    });
    return row ? toDomain(row) : undefined;
  }

  async lockAdministration(): Promise<void> {
    await this.database.lock('users:administration');
  }

  async findByEmail(email: string): Promise<User | undefined> {
    const row = await this.rows.findOneBy({ email });
    return row ? toDomain(row) : undefined;
  }

  async findPage({ page, limit }: Pagination): Promise<Page<User>> {
    const [rows, total] = await this.rows.findAndCount({
      order: { createdAt: 'DESC', id: 'DESC' },
      take: limit,
      skip: (page - 1) * limit,
    });
    return { items: rows.map(toDomain), total, page, limit };
  }

  private async translateConflict<T>(write: () => Promise<T>): Promise<T> {
    try {
      return await write();
    } catch (error) {
      if (
        isConstraintViolation(
          error,
          PostgresErrorCode.uniqueViolation,
          USER_EMAIL_CONSTRAINT,
        )
      ) {
        throw new EmailTakenError();
      }
      throw error;
    }
  }
}
