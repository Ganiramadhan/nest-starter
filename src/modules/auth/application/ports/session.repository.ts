import type { Session } from '../../domain/session';

export interface SessionRepository {
  /** Per-user lock, held until the unit of work ends. */
  lockUser(userId: string): Promise<void>;
  /** @throws AccountUnavailableError when the user no longer exists. */
  insert(session: Session): Promise<void>;
  findByTokenHash(tokenHash: string): Promise<Session | undefined>;
  /** Atomic. False if already rotated or gone. */
  markRotated(id: string, now: Date): Promise<boolean>;
  deleteFamily(familyId: string): Promise<void>;
  deleteAllForUser(userId: string): Promise<void>;
  deleteExpired(now: Date): Promise<number>;
}

export const SESSION_REPOSITORY = Symbol('SESSION_REPOSITORY');
