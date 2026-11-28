import type { AccessTokenClaims, AccessTokens } from '../ports/access-tokens';
import type { Account, AccountDirectory } from '../ports/account-directory';
import type { RefreshTokenGenerator } from '../ports/refresh-token-generator';
import type { SessionRepository } from '../ports/session.repository';
import type { Session } from '../../domain/session';
import type { UnitOfWork } from '../../../../shared/kernel/unit-of-work';

/** Runs one unit of work at a time, like the per-user lock does. No rollback. */
export function serialUnitOfWork(): UnitOfWork {
  let queue: Promise<unknown> = Promise.resolve();
  return {
    run: <T>(work: () => Promise<T>): Promise<T> => {
      const result = queue.then(work);
      queue = result.catch(() => {});
      return result;
    },
  };
}

export class InMemorySessionRepository implements SessionRepository {
  readonly rows = new Map<string, Session>();

  async lockUser(): Promise<void> {}

  async insert(session: Session): Promise<void> {
    this.rows.set(session.tokenHash, { ...session });
  }

  async findByTokenHash(tokenHash: string): Promise<Session | undefined> {
    const session = this.rows.get(tokenHash);
    return session && { ...session };
  }

  async markRotated(id: string, now: Date): Promise<boolean> {
    const session = [...this.rows.values()].find((row) => row.id === id);
    if (!session || session.rotatedAt) return false;
    session.rotatedAt = now;
    return true;
  }

  async deleteFamily(familyId: string): Promise<void> {
    this.deleteWhere((session) => session.familyId === familyId);
  }

  async deleteAllForUser(userId: string): Promise<void> {
    this.deleteWhere((session) => session.userId === userId);
  }

  async deleteExpired(now: Date): Promise<number> {
    const before = this.rows.size;
    this.deleteWhere((session) => session.expiresAt <= now);
    return before - this.rows.size;
  }

  private deleteWhere(matches: (session: Session) => boolean): void {
    for (const [key, session] of this.rows) {
      if (matches(session)) this.rows.delete(key);
    }
  }
}

export class InMemoryAccountDirectory implements AccountDirectory {
  readonly accounts = new Map<string, Account & { password: string }>();

  async register(input: { email: string; password: string }): Promise<Account> {
    const account = {
      id: input.email,
      role: 'user' as const,
      isActive: true,
      tokenVersion: 0,
      password: input.password,
    };
    this.accounts.set(account.id, account);
    return account;
  }

  async verifyCredentials(
    email: string,
    password: string,
  ): Promise<Account | undefined> {
    const account = this.accounts.get(email);
    return account?.isActive && account.password === password
      ? account
      : undefined;
  }

  async hold(id: string): Promise<Account | undefined> {
    return this.findById(id);
  }

  async findById(id: string): Promise<Account | undefined> {
    return this.accounts.get(id);
  }
}

export const fakeAccessTokens: AccessTokens = {
  ttlSeconds: 900,
  issue: async (claims) => JSON.stringify(claims),
  verify: async (token) => {
    try {
      return JSON.parse(token) as AccessTokenClaims;
    } catch {
      return undefined;
    }
  },
};

export function sequentialRefreshTokens(): RefreshTokenGenerator {
  let sequence = 0;
  return {
    generate: () => `refresh-${(sequence += 1)}`,
    hash: (token) => `hash:${token}`,
  };
}
