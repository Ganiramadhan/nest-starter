import type { Clock } from '../../../../shared/kernel/clock';
import type { User, UserChanges } from '../../domain/user';
import {
  EmailTakenError,
  SelfAdministrationError,
  UserChangedError,
  UserNotFoundError,
} from '../../domain/user.errors';
import type { UserRepository } from '../ports/user.repository';

/**
 * Updates any user. Callers must not change their own access, so an
 * administrator cannot lock themselves out.
 */
export class UpdateUserUseCase {
  constructor(
    private readonly users: UserRepository,
    private readonly clock: Clock,
  ) {}

  async execute(
    actorId: string,
    id: string,
    changes: UserChanges,
  ): Promise<User> {
    const current = await this.users.findById(id);
    if (!current) throw new UserNotFoundError();

    const updated = current.update(changes, this.clock.now());
    const accessChanged = updated.tokenVersion !== current.tokenVersion;
    if (actorId === id && accessChanged) throw new SelfAdministrationError();

    if (updated.email !== current.email) {
      const owner = await this.users.findByEmail(updated.email);
      if (owner && owner.id !== id) throw new EmailTakenError();
    }

    if (!(await this.users.update(updated))) throw new UserChangedError();
    return updated;
  }
}
