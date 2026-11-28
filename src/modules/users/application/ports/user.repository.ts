import type { Page, Pagination } from '../../../../shared/kernel/pagination';
import type { User } from '../../domain/user';

export interface UserRepository {
  /** @throws EmailTakenError when another user already has the email. */
  insert(user: User): Promise<void>;
  /**
   * Saves only if the stored user has not changed since `user` was read.
   * Returns false otherwise, including when the user no longer exists.
   * @throws EmailTakenError when another user already has the email.
   */
  update(user: User): Promise<boolean>;
  /** Returns false when there was nothing to delete. */
  delete(id: string): Promise<boolean>;
  findById(id: string): Promise<User | undefined>;
  /** Expects a normalized email. */
  findByEmail(email: string): Promise<User | undefined>;
  /** Newest first. */
  findPage(pagination: Pagination): Promise<Page<User>>;
}

export const USER_REPOSITORY = Symbol('USER_REPOSITORY');
