import { InvalidUserError } from './user.errors';

export const PASSWORD_MIN_LENGTH = 8;
/** Bounds the work an attacker can force the password hash to do. */
export const PASSWORD_MAX_LENGTH = 128;

export function assertAcceptablePassword(password: string): void {
  if (
    password.length < PASSWORD_MIN_LENGTH ||
    password.length > PASSWORD_MAX_LENGTH
  ) {
    throw new InvalidUserError(
      `password must be between ${PASSWORD_MIN_LENGTH} and ${PASSWORD_MAX_LENGTH} characters`,
    );
  }
}
