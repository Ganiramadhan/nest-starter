import type { Clock } from '../../../../shared/kernel/clock';
import type { UnitOfWork } from '../../../../shared/kernel/unit-of-work';
import { InvalidRefreshTokenError } from '../../domain/auth.errors';
import { isExpired } from '../../domain/session';
import { lockSessions } from '../lock-sessions';
import type { Account, AccountDirectory } from '../ports/account-directory';
import type { RefreshTokenGenerator } from '../ports/refresh-token-generator';
import type { SessionRepository } from '../ports/session.repository';
import type { TokenIssuer, TokenPair } from '../token-issuer';

/** Each token works once; reuse suggests theft and ends every session. */
export class RefreshSessionUseCase {
  constructor(
    private readonly sessions: SessionRepository,
    private readonly accounts: AccountDirectory,
    private readonly refreshTokens: RefreshTokenGenerator,
    private readonly tokens: TokenIssuer,
    private readonly clock: Clock,
    private readonly unitOfWork: UnitOfWork,
  ) {}

  async execute(refreshToken: string): Promise<TokenPair> {
    const tokenHash = this.refreshTokens.hash(refreshToken);
    const found = await this.sessions.findByTokenHash(tokenHash);
    if (!found) throw new InvalidRefreshTokenError();

    const pair = await this.unitOfWork.run(async () => {
      // Locked, or a session could survive a concurrent reuse.
      const account = await lockSessions(
        this.sessions,
        this.accounts,
        found.userId,
      );
      return this.exchange(tokenHash, account);
    });
    // Thrown only after the commit: inside, it would roll back the deletions.
    if (!pair) throw new InvalidRefreshTokenError();
    return pair;
  }

  private async exchange(
    tokenHash: string,
    account: Account | undefined,
  ): Promise<TokenPair | undefined> {
    // Read again: it may have changed while waiting for the lock.
    const session = await this.sessions.findByTokenHash(tokenHash);
    if (!session) return undefined;

    if (session.rotatedAt) {
      await this.sessions.deleteAllForUser(session.userId);
      return undefined;
    }

    const now = this.clock.now();
    if (
      isExpired(session, now) ||
      !account?.isActive ||
      account.tokenVersion !== session.tokenVersion
    ) {
      await this.sessions.deleteFamily(session.familyId);
      return undefined;
    }

    if (!(await this.sessions.markRotated(session.id, now))) return undefined;
    return this.tokens.issue(account, session.familyId);
  }
}
