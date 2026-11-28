import {
  CreateUserUseCase,
  GetUserUseCase,
  HoldUserUseCase,
  User,
  UserNotFoundError,
  VerifyCredentialsUseCase,
} from '../../../users';
import type {
  Account,
  AccountDirectory,
} from '../../application/ports/account-directory';

// The password hash never leaves the users module.
const toAccount = (user: User): Account => ({
  id: user.id,
  role: user.role,
  isActive: user.isActive,
  tokenVersion: user.tokenVersion,
});

export class UsersAccountDirectory implements AccountDirectory {
  constructor(
    private readonly createUser: CreateUserUseCase,
    private readonly getUser: GetUserUseCase,
    private readonly holdUser: HoldUserUseCase,
    private readonly checkCredentials: VerifyCredentialsUseCase,
  ) {}

  async register(input: {
    email: string;
    name: string;
    password: string;
  }): Promise<Account> {
    return toAccount(await this.createUser.execute({ ...input, role: 'user' }));
  }

  async verifyCredentials(
    email: string,
    password: string,
  ): Promise<Account | undefined> {
    const user = await this.checkCredentials.execute(email, password);
    return user && toAccount(user);
  }

  async hold(id: string): Promise<Account | undefined> {
    const user = await this.holdUser.execute(id);
    return user && toAccount(user);
  }

  async findById(id: string): Promise<Account | undefined> {
    try {
      return toAccount(await this.getUser.execute(id));
    } catch (error) {
      if (error instanceof UserNotFoundError) return undefined;
      throw error;
    }
  }
}
