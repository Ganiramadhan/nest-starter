import type { Clock } from '../../../../shared/kernel/clock';
import type { SessionRepository } from '../ports/session.repository';

export class PurgeExpiredSessionsUseCase {
  constructor(
    private readonly sessions: SessionRepository,
    private readonly clock: Clock,
  ) {}

  execute(): Promise<number> {
    return this.sessions.deleteExpired(this.clock.now());
  }
}
