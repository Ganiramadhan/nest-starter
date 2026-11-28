import { QueryFailedError, Repository } from 'typeorm';
import type { Page, Pagination } from '../../../../shared/kernel/pagination';
import type { UserRepository } from '../../application/ports/user.repository';
import type { User } from '../../domain/user';
import { EmailTakenError } from '../../domain/user.errors';
import { toDomain, toOrm } from './user.mapper';
import { USER_EMAIL_CONSTRAINT, UserOrmEntity } from './user.orm-entity';

const UNIQUE_VIOLATION = '23505';

export class TypeOrmUserRepository implements UserRepository {
  constructor(private readonly rows: Repository<UserOrmEntity>) {}

  async insert(user: User): Promise<void> {
    await this.translateConflict(() => this.rows.insert(toOrm(user)));
  }

  // The revision in the WHERE clause is an optimistic lock: without it, a stale
  // write could silently reactivate a user that was just deactivated.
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

  async findByEmail(email: string): Promise<User | undefined> {
    const row = await this.rows.findOneBy({ email });
    return row ? toDomain(row) : undefined;
  }

  async findPage({ limit, offset }: Pagination): Promise<Page<User>> {
    const [rows, total] = await this.rows.findAndCount({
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
        if (code === UNIQUE_VIOLATION && constraint === USER_EMAIL_CONSTRAINT) {
          throw new EmailTakenError();
        }
      }
      throw error;
    }
  }
}
