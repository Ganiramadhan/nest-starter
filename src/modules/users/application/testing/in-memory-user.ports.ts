import type { Page, Pagination } from '../../../../shared/kernel/pagination';
import { User } from '../../domain/user';
import { EmailTakenError } from '../../domain/user.errors';
import type { PasswordHasher } from '../ports/password-hasher';
import type { UserRepository } from '../ports/user.repository';

export class InMemoryUserRepository implements UserRepository {
  readonly rows = new Map<string, User>();

  async insert(user: User): Promise<void> {
    this.assertEmailIsFree(user);
    this.rows.set(user.id, user);
  }

  async update(user: User): Promise<boolean> {
    const stored = this.rows.get(user.id)?.toSnapshot();
    const next = user.toSnapshot();
    if (!stored || stored.revision !== next.revision) return false;
    this.assertEmailIsFree(user);
    this.rows.set(
      user.id,
      User.restore({ ...next, revision: next.revision + 1 }),
    );
    return true;
  }

  async delete(id: string): Promise<boolean> {
    return this.rows.delete(id);
  }

  async findById(id: string): Promise<User | undefined> {
    return this.rows.get(id);
  }

  async findByIdAndHold(id: string): Promise<User | undefined> {
    return this.rows.get(id);
  }

  async lockAdministration(): Promise<void> {}

  async findByEmail(email: string): Promise<User | undefined> {
    return [...this.rows.values()].find((user) => user.email === email);
  }

  async findPage({ page, limit }: Pagination): Promise<Page<User>> {
    const all = [...this.rows.values()].reverse();
    const start = (page - 1) * limit;
    return {
      items: all.slice(start, start + limit),
      total: all.length,
      page,
      limit,
    };
  }

  private assertEmailIsFree(user: User): void {
    for (const other of this.rows.values()) {
      if (other.id !== user.id && other.email === user.email) {
        throw new EmailTakenError();
      }
    }
  }
}

export const fakeHasher: PasswordHasher = {
  hash: async (password) => `hashed:${password}`,
  verify: async (password, hash) => hash === `hashed:${password}`,
};
