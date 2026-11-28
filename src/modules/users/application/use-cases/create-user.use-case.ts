import type { Clock } from '../../../../shared/kernel/clock';
import type { IdGenerator } from '../../../../shared/kernel/id-generator';
import type { Role } from '../../../../shared/kernel/role';
import { assertAcceptablePassword } from '../../domain/password';
import { User } from '../../domain/user';
import { EmailTakenError } from '../../domain/user.errors';
import type { PasswordHasher } from '../ports/password-hasher';
import type { UserRepository } from '../ports/user.repository';

export interface CreateUserInput {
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
  ) {}

  async execute({ password, ...input }: CreateUserInput): Promise<User> {
    assertAcceptablePassword(password);
    const user = User.create({
      ...input,
      id: this.ids.generate(),
      passwordHash: await this.hasher.hash(password),
      now: this.clock.now(),
    });

    if (await this.users.findByEmail(user.email)) throw new EmailTakenError();

    await this.users.insert(user);
    return user;
  }
}
