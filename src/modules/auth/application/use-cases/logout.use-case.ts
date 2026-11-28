import type { RefreshTokenGenerator } from '../ports/refresh-token-generator';
import type { SessionRepository } from '../ports/session.repository';

/**
 * Ends one session. Succeeds for unknown tokens too. The access token stays
 * valid until it expires.
 */
export class LogoutUseCase {
  constructor(
    private readonly sessions: SessionRepository,
    private readonly refreshTokens: RefreshTokenGenerator,
  ) {}

  async execute(refreshToken: string): Promise<void> {
    await this.sessions.deleteByTokenHash(
      this.refreshTokens.hash(refreshToken),
    );
  }
}
