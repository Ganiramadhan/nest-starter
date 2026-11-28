import { IsNull, LessThanOrEqual, Repository } from 'typeorm';
import type { SessionRepository } from '../../application/ports/session.repository';
import type { Session } from '../../domain/session';
import { SessionOrmEntity } from './session.orm-entity';

// `Session` is a plain record, so the ORM entity maps to it field by field.
const toDomain = (row: SessionOrmEntity): Session => ({
  id: row.id,
  userId: row.userId,
  tokenHash: row.tokenHash,
  tokenVersion: row.tokenVersion,
  createdAt: row.createdAt,
  expiresAt: row.expiresAt,
  rotatedAt: row.rotatedAt,
});

export class TypeOrmSessionRepository implements SessionRepository {
  constructor(private readonly rows: Repository<SessionOrmEntity>) {}

  async insert(session: Session): Promise<void> {
    await this.rows.insert({ ...session });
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

  async deleteByTokenHash(tokenHash: string): Promise<void> {
    await this.rows.delete({ tokenHash });
  }

  async deleteAllForUser(userId: string): Promise<void> {
    await this.rows.delete({ userId });
  }

  async deleteExpiredForUser(userId: string, now: Date): Promise<void> {
    await this.rows.delete({ userId, expiresAt: LessThanOrEqual(now) });
  }
}
