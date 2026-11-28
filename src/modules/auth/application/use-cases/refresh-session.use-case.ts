import type { Clock } from '../../../../shared/kernel/clock';
import { InvalidRefreshTokenError } from '../../domain/auth.errors';
import { isExpired } from '../../domain/session';
import type { AccountDirectory } from '../ports/account-directory';
import type { RefreshTokenGenerator } from '../ports/refresh-token-generator';
import type { SessionRepository } from '../ports/session.repository';
import type { TokenIssuer, TokenPair } from '../token-issuer';

/**
 * Exchanges a refresh token for a new pair. Each token works once: reusing one
 * suggests it was stolen, so every session of the user is ended.
 */
export class RefreshSessionUseCase {
  constructor(
    private readonly sessions: SessionRepository,
    private readonly accounts: AccountDirectory,
    private readonly refreshTokens: RefreshTokenGenerator,
    private readonly tokens: TokenIssuer,
    private readonly clock: Clock,
  ) {}

  async execute(refreshToken: string): Promise<TokenPair> {
    const tokenHash = this.refreshTokens.hash(refreshToken);
    const session = await this.sessions.findByTokenHash(tokenHash);
    if (!session) throw new InvalidRefreshTokenError();

    if (session.rotatedAt) return this.endAllSessions(session.userId);

    const now = this.clock.now();
    const account = await this.accounts.findById(session.userId);
    if (
      isExpired(session, now) ||
      !account?.isActive ||
      account.tokenVersion !== session.tokenVersion
    ) {
      await this.sessions.deleteByTokenHash(tokenHash);
      throw new InvalidRefreshTokenError();
    }

    // Of two concurrent requests with the same token, only one gets this far.
    if (!(await this.sessions.markRotated(session.id, now))) {
      return this.endAllSessions(session.userId);
    }
    return this.tokens.issue(account);
  }

  private async endAllSessions(userId: string): Promise<never> {
    await this.sessions.deleteAllForUser(userId);
    throw new InvalidRefreshTokenError();
  }
}
