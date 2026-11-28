import type { Session } from '../../domain/session';

export interface SessionRepository {
  insert(session: Session): Promise<void>;
  findByTokenHash(tokenHash: string): Promise<Session | undefined>;
  /**
   * Atomically marks an unused session as rotated. Returns false when it was
   * already rotated or no longer exists.
   */
  markRotated(id: string, now: Date): Promise<boolean>;
  deleteByTokenHash(tokenHash: string): Promise<void>;
  deleteAllForUser(userId: string): Promise<void>;
  deleteExpiredForUser(userId: string, now: Date): Promise<void>;
}

export const SESSION_REPOSITORY = Symbol('SESSION_REPOSITORY');
