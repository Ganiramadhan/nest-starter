import type { Clock } from '../../../../shared/kernel/clock';
import type { UnitOfWork } from '../../../../shared/kernel/unit-of-work';
import type { User, UserChanges } from '../../domain/user';
import {
  SelfAdministrationError,
  UserChangedError,
  UserNotFoundError,
} from '../../domain/user.errors';
import type { UserRepository } from '../ports/user.repository';
import { requireAdministrator } from '../require-administrator';

export class UpdateUserUseCase {
  constructor(
    private readonly users: UserRepository,
    private readonly clock: Clock,
    private readonly unitOfWork: UnitOfWork,
  ) {}

  execute(actorId: string, id: string, changes: UserChanges): Promise<User> {
    if (actorId === id) return this.apply(actorId, id, changes);

    return this.unitOfWork.run(async () => {
      await requireAdministrator(this.users, actorId);
      return this.apply(actorId, id, changes);
    });
  }

  private async apply(
    actorId: string,
    id: string,
    changes: UserChanges,
  ): Promise<User> {
    const current = await this.users.findById(id);
    if (!current) throw new UserNotFoundError();

    const updated = current.update(changes, this.clock.now());
    const accessChanged = updated.tokenVersion !== current.tokenVersion;
    if (actorId === id && accessChanged) throw new SelfAdministrationError();

    if (!(await this.users.update(updated))) throw new UserChangedError();
    return updated;
  }
}
