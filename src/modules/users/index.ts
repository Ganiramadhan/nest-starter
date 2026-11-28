// Public API of the users module. Code outside it imports only from here.
import type { INestApplicationContext } from '@nestjs/common';
import { CreateUserUseCase } from './application/use-cases/create-user.use-case';
import { seedAdminUser } from './infrastructure/seed/admin.seeder';

export { CreateUserUseCase } from './application/use-cases/create-user.use-case';
export { GetUserUseCase } from './application/use-cases/get-user.use-case';
export { VerifyCredentialsUseCase } from './application/use-cases/verify-credentials.use-case';
export type { User } from './domain/user';
export { UserNotFoundError } from './domain/user.errors';
export { UsersModule } from './users.module';

export function seedAdmin(
  app: INestApplicationContext,
  credentials: { email: string; password: string },
) {
  return seedAdminUser(app.get(CreateUserUseCase), credentials);
}
