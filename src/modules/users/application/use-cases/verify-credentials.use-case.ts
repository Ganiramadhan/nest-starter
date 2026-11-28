import { PASSWORD_MAX_LENGTH } from '../../domain/password';
import { normalizeEmail, User } from '../../domain/user';
import type { PasswordHasher } from '../ports/password-hasher';
import type { UserRepository } from '../ports/user.repository';

/**
 * Returns the active user matching the credentials. An unknown email costs as
 * much as a wrong password, so timing does not reveal which emails exist.
 */
export class VerifyCredentialsUseCase {
  private decoyHash?: Promise<string>;

  constructor(
    private readonly users: UserRepository,
    private readonly hasher: PasswordHasher,
  ) {}

  async execute(email: string, password: string): Promise<User | undefined> {
    if (password.length > PASSWORD_MAX_LENGTH) return undefined;

    const user = await this.users.findByEmail(normalizeEmail(email));
    const hash =
      user?.passwordHash ??
      (await (this.decoyHash ??= this.hasher.hash('decoy-password')));
    const matches = await this.hasher.verify(password, hash);

    return user && matches && user.isActive ? user : undefined;
  }
}
