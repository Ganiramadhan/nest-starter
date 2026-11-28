import type { INestApplicationContext } from '@nestjs/common';
import { CreateUserUseCase } from './application/use-cases/create-user.use-case';
import { seedAdminUser } from './infrastructure/seed/admin.seeder';

export { CreateUserUseCase } from './application/use-cases/create-user.use-case';
export { GetUserUseCase } from './application/use-cases/get-user.use-case';
export { HoldUserUseCase } from './application/use-cases/hold-user.use-case';
export { VerifyCredentialsUseCase } from './application/use-cases/verify-credentials.use-case';
export { PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH } from './domain/password';
export { EMAIL_MAX_LENGTH, USER_NAME_MAX_LENGTH } from './domain/user';
export type { User } from './domain/user';
export { UserNotFoundError } from './domain/user.errors';
export { UsersModule } from './users.module';

export function seedAdmin(
  app: INestApplicationContext,
  credentials: { email: string; password: string },
) {
  return seedAdminUser(app.get(CreateUserUseCase), credentials);
}
