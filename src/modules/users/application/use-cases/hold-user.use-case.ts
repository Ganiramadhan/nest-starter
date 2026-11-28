import type { User } from '../../domain/user';
import type { UserRepository } from '../ports/user.repository';

/** Call in a unit of work: blocks deletion of the user until it ends. */
export class HoldUserUseCase {
  constructor(private readonly users: UserRepository) {}

  execute(id: string): Promise<User | undefined> {
    return this.users.findByIdAndHold(id);
  }
}
