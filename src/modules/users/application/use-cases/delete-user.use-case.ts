import {
  SelfAdministrationError,
  UserNotFoundError,
} from '../../domain/user.errors';
import type { UserRepository } from '../ports/user.repository';

export class DeleteUserUseCase {
  constructor(private readonly users: UserRepository) {}

  async execute(actorId: string, id: string): Promise<void> {
    if (actorId === id) throw new SelfAdministrationError();
    if (!(await this.users.delete(id))) throw new UserNotFoundError();
  }
}
