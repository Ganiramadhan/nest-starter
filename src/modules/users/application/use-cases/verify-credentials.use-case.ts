import { PASSWORD_MAX_LENGTH } from '../../domain/password';
import { normalizeEmail, User } from '../../domain/user';
import type { PasswordHasher } from '../ports/password-hasher';
import type { UserRepository } from '../ports/user.repository';

/** Unknown emails cost as much as wrong passwords (timing). */
export class VerifyCredentialsUseCase {
  private decoyHash?: Promise<string>;

  constructor(
    private readonly users: UserRepository,
    private readonly hasher: PasswordHasher,
  ) {}

  async execute(email: string, password: string): Promise<User | undefined> {
    if (password.length > PASSWORD_MAX_LENGTH) return undefined;
    // No stored email has a null byte, and PostgreSQL fails on one.
    if (email.includes('\u0000')) return undefined;

    const user = await this.users.findByEmail(normalizeEmail(email));
    const hash = user?.passwordHash ?? (await this.decoy());
    const matches = await this.hasher.verify(password, hash);

    return user && matches && user.isActive ? user : undefined;
  }

  private decoy(): Promise<string> {
    // A failure is not cached, or every later unknown email would fail too.
    return (this.decoyHash ??= this.hasher
      .hash('decoy-password')
      .catch((error: unknown) => {
        this.decoyHash = undefined;
        throw error;
      }));
  }
}
