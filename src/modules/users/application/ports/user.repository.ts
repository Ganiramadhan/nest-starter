import type { Page, Pagination } from '../../../../shared/kernel/pagination';
import type { User } from '../../domain/user';

export interface UserRepository {
  /** @throws EmailTakenError */
  insert(user: User): Promise<void>;
  /** False if the user changed or vanished since it was read. @throws EmailTakenError */
  update(user: User): Promise<boolean>;
  delete(id: string): Promise<boolean>;
  findById(id: string): Promise<User | undefined>;
  /** Like `findById`, but blocks deletion until the unit of work ends. */
  findByIdAndHold(id: string): Promise<User | undefined>;
  /** Global lock for admin changes, held until the unit of work ends. */
  lockAdministration(): Promise<void>;
  /** Expects a normalized email. */
  findByEmail(email: string): Promise<User | undefined>;
  /** Newest first. */
  findPage(pagination: Pagination): Promise<Page<User>>;
}

export const USER_REPOSITORY = Symbol('USER_REPOSITORY');
