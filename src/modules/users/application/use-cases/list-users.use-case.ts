import type { Page, Pagination } from '../../../../shared/kernel/pagination';
import type { User } from '../../domain/user';
import type { UserRepository } from '../ports/user.repository';

export class ListUsersUseCase {
  constructor(private readonly users: UserRepository) {}

  execute(pagination: Pagination): Promise<Page<User>> {
    return this.users.findPage(pagination);
  }
}
