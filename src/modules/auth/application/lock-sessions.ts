import type { Account, AccountDirectory } from './ports/account-directory';
import type { SessionRepository } from './ports/session.repository';

/** Call in a unit of work. Hold the account before touching sessions (deadlock). */
export async function lockSessions(
  sessions: SessionRepository,
  accounts: AccountDirectory,
  userId: string,
): Promise<Account | undefined> {
  await sessions.lockUser(userId);
  return accounts.hold(userId);
}
