import { AdministratorRequiredError } from '../domain/user.errors';
import type { UserRepository } from './ports/user.repository';

/** Call in a unit of work: the actor may have lost their rights since the guard ran. */
export async function requireAdministrator(
  users: UserRepository,
  actorId: string,
): Promise<void> {
  await users.lockAdministration();
  const actor = await users.findById(actorId);
  if (!actor?.isAdministrator) throw new AdministratorRequiredError();
}
