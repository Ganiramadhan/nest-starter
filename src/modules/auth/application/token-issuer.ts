import type { Clock } from '../../../shared/kernel/clock';
import type { IdGenerator } from '../../../shared/kernel/id-generator';
import type { AccessTokens } from './ports/access-tokens';
import type { Account } from './ports/account-directory';
import type { RefreshTokenGenerator } from './ports/refresh-token-generator';
import type { SessionRepository } from './ports/session.repository';

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
  /** In seconds. */
  expiresIn: number;
}

export class TokenIssuer {
  constructor(
    private readonly sessions: SessionRepository,
    private readonly accessTokens: AccessTokens,
    private readonly refreshTokens: RefreshTokenGenerator,
    private readonly clock: Clock,
    private readonly ids: IdGenerator,
    private readonly refreshTtlMs: number,
  ) {}

  /** Pass `familyId` to continue a login; without it, a new one starts. */
  async issue(
    account: Account,
    familyId: string = this.ids.generate(),
  ): Promise<TokenPair> {
    const now = this.clock.now();
    const refreshToken = this.refreshTokens.generate();

    await this.sessions.insert({
      id: this.ids.generate(),
      userId: account.id,
      familyId,
      tokenHash: this.refreshTokens.hash(refreshToken),
      tokenVersion: account.tokenVersion,
      createdAt: now,
      expiresAt: new Date(now.getTime() + this.refreshTtlMs),
      rotatedAt: null,
    });

    return {
      accessToken: await this.accessTokens.issue({
        userId: account.id,
        tokenVersion: account.tokenVersion,
      }),
      refreshToken,
      expiresIn: this.accessTokens.ttlSeconds,
    };
  }
}
