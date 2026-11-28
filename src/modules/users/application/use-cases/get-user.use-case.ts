import type { User } from '../../domain/user';
import { UserNotFoundError } from '../../domain/user.errors';
import type { UserRepository } from '../ports/user.repository';

export class GetUserUseCase {
  constructor(private readonly users: UserRepository) {}

  async execute(id: string): Promise<User> {
    const user = await this.users.findById(id);
    if (!user) throw new UserNotFoundError();
    return user;
  }
}
