import type { Clock } from '../../../../shared/kernel/clock';
import { assertAcceptablePassword } from '../../domain/password';
import {
  UserChangedError,
  UserNotFoundError,
  WrongCurrentPasswordError,
} from '../../domain/user.errors';
import type { PasswordHasher } from '../ports/password-hasher';
import type { UserRepository } from '../ports/user.repository';

export class ChangePasswordUseCase {
  constructor(
    private readonly users: UserRepository,
    private readonly hasher: PasswordHasher,
    private readonly clock: Clock,
  ) {}

  async execute(
    id: string,
    input: { currentPassword: string; newPassword: string },
  ): Promise<void> {
    const user = await this.users.findById(id);
    if (!user) throw new UserNotFoundError();

    if (!(await this.hasher.verify(input.currentPassword, user.passwordHash))) {
      throw new WrongCurrentPasswordError();
    }
    assertAcceptablePassword(input.newPassword);

    const updated = user.withPasswordHash(
      await this.hasher.hash(input.newPassword),
      this.clock.now(),
    );
    if (!(await this.users.update(updated))) throw new UserChangedError();
  }
}
