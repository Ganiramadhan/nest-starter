import { IsNull, Repository } from 'typeorm';
import {
  isConstraintViolation,
  PostgresErrorCode,
} from '../../../../infrastructure/database/postgres-errors';
import type { TransactionManager } from '../../../../infrastructure/database/transaction-manager';
import type { SessionRepository } from '../../application/ports/session.repository';
import { AccountUnavailableError } from '../../domain/auth.errors';
import type { Session } from '../../domain/session';
import {
  SESSION_USER_CONSTRAINT,
  SessionOrmEntity,
} from './session.orm-entity';

const toDomain = (row: SessionOrmEntity): Session => ({
  id: row.id,
  userId: row.userId,
  familyId: row.familyId,
  tokenHash: row.tokenHash,
  tokenVersion: row.tokenVersion,
  createdAt: row.createdAt,
  expiresAt: row.expiresAt,
  rotatedAt: row.rotatedAt,
});

export class TypeOrmSessionRepository implements SessionRepository {
  constructor(private readonly database: TransactionManager) {}

  private get rows(): Repository<SessionOrmEntity> {
    return this.database.repository(SessionOrmEntity);
  }

  // Advisory: also covers rows that do not exist yet.
  async lockUser(userId: string): Promise<void> {
    await this.database.lock(`sessions:${userId}`);
  }

  async insert(session: Session): Promise<void> {
    try {
      await this.rows.insert({ ...session });
    } catch (error) {
      // The user was deleted after their credentials were checked.
      if (
        isConstraintViolation(
          error,
          PostgresErrorCode.foreignKeyViolation,
          SESSION_USER_CONSTRAINT,
        )
      ) {
        throw new AccountUnavailableError();
      }
      throw error;
    }
  }

  async findByTokenHash(tokenHash: string): Promise<Session | undefined> {
    const row = await this.rows.findOneBy({ tokenHash });
    return row ? toDomain(row) : undefined;
  }

  async markRotated(id: string, now: Date): Promise<boolean> {
    const result = await this.rows.update(
      { id, rotatedAt: IsNull() },
      { rotatedAt: now },
    );
    return result.affected === 1;
  }

  async deleteFamily(familyId: string): Promise<void> {
    await this.rows.delete({ familyId });
  }

  async deleteAllForUser(userId: string): Promise<void> {
    await this.rows.delete({ userId });
  }

  // SKIP LOCKED: never waits, so it cannot deadlock.
  async deleteExpired(now: Date): Promise<number> {
    const expired = this.rows
      .createQueryBuilder('session')
      .select('session.id')
      .where('session.expiresAt <= :now')
      .setLock('pessimistic_write')
      .setOnLocked('skip_locked');
    const result = await this.rows
      .createQueryBuilder()
      .delete()
      .where(`id IN (${expired.getQuery()})`, { now })
      .execute();
    return result.affected ?? 0;
  }
}
