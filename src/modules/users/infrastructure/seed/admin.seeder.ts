import type { CreateUserUseCase } from '../../application/use-cases/create-user.use-case';
import { EmailTakenError } from '../../domain/user.errors';

/** Idempotent: an existing user with this email is left untouched. */
export async function seedAdminUser(
  createUser: CreateUserUseCase,
  credentials: { email: string; password: string },
): Promise<'created' | 'exists'> {
  try {
    await createUser.execute({
      ...credentials,
      name: 'Administrator',
      role: 'admin',
    });
    return 'created';
  } catch (error) {
    if (!(error instanceof EmailTakenError)) throw error;
    return 'exists';
  }
}
