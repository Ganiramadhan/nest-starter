import type { UnitOfWork } from '../../../../shared/kernel/unit-of-work';
import {
  SelfAdministrationError,
  UserNotFoundError,
} from '../../domain/user.errors';
import type { UserRepository } from '../ports/user.repository';
import { requireAdministrator } from '../require-administrator';

export class DeleteUserUseCase {
  constructor(
    private readonly users: UserRepository,
    private readonly unitOfWork: UnitOfWork,
  ) {}

  async execute(actorId: string, id: string): Promise<void> {
    if (actorId === id) throw new SelfAdministrationError();

    await this.unitOfWork.run(async () => {
      await requireAdministrator(this.users, actorId);
      if (!(await this.users.delete(id))) throw new UserNotFoundError();
    });
  }
}
