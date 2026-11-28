import type { UnitOfWork } from '../../../../shared/kernel/unit-of-work';
import { lockSessions } from '../lock-sessions';
import type { AccountDirectory } from '../ports/account-directory';
import type { RefreshTokenGenerator } from '../ports/refresh-token-generator';
import type { SessionRepository } from '../ports/session.repository';

/** Ends the whole login, including a token being exchanged right now. */
export class LogoutUseCase {
  constructor(
    private readonly sessions: SessionRepository,
    private readonly accounts: AccountDirectory,
    private readonly refreshTokens: RefreshTokenGenerator,
    private readonly unitOfWork: UnitOfWork,
  ) {}

  async execute(refreshToken: string): Promise<void> {
    const session = await this.sessions.findByTokenHash(
      this.refreshTokens.hash(refreshToken),
    );
    if (!session) return;

    await this.unitOfWork.run(async () => {
      await lockSessions(this.sessions, this.accounts, session.userId);
      await this.sessions.deleteFamily(session.familyId);
    });
  }
}
