import { QueryFailedError } from 'typeorm';

export const PostgresErrorCode = {
  foreignKeyViolation: '23503',
  uniqueViolation: '23505',
} as const;

export function isConstraintViolation(
  error: unknown,
  code: (typeof PostgresErrorCode)[keyof typeof PostgresErrorCode],
  constraint: string,
): boolean {
  if (!(error instanceof QueryFailedError)) return false;
  const cause = error.driverError as { code?: string; constraint?: string };
  return cause.code === code && cause.constraint === constraint;
}
