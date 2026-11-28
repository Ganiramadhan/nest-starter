import type { Clock } from '../../../../shared/kernel/clock';
import type { IdGenerator } from '../../../../shared/kernel/id-generator';
import type { Role } from '../../../../shared/kernel/role';
import type { UnitOfWork } from '../../../../shared/kernel/unit-of-work';
import { assertAcceptablePassword } from '../../domain/password';
import { User } from '../../domain/user';
import type { PasswordHasher } from '../ports/password-hasher';
import type { UserRepository } from '../ports/user.repository';
import { requireAdministrator } from '../require-administrator';

interface CreateUserInput {
  email: string;
  name: string;
  password: string;
  role: Role;
}

export class CreateUserUseCase {
  constructor(
    private readonly users: UserRepository,
    private readonly hasher: PasswordHasher,
    private readonly clock: Clock,
    private readonly ids: IdGenerator,
    private readonly unitOfWork: UnitOfWork,
  ) {}

  /** Pass `actorId` when an administrator creates the user for someone else. */
  async execute(
    { password, ...input }: CreateUserInput,
    actorId?: string,
  ): Promise<User> {
    assertAcceptablePassword(password);
    const user = User.create({
      ...input,
      id: this.ids.generate(),
      passwordHash: await this.hasher.hash(password),
      now: this.clock.now(),
    });

    if (actorId === undefined) {
      await this.users.insert(user);
    } else {
      // Hashing is slow, so it happens before the lock is taken.
      await this.unitOfWork.run(async () => {
        await requireAdministrator(this.users, actorId);
        await this.users.insert(user);
      });
    }
    return user;
  }
}
