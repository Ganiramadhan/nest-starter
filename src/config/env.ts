import { plainToInstance, Transform } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsNotEmpty,
  IsString,
  Max,
  Min,
  validateSync,
} from 'class-validator';

export const NODE_ENVS = ['development', 'test', 'production'] as const;
export type NodeEnv = (typeof NODE_ENVS)[number];

// Anything that is not a plain integer is kept as is, so validation rejects it.
const ToInteger = () =>
  Transform(({ value }) =>
    typeof value === 'string' && /^-?\d+$/.test(value) ? Number(value) : value,
  );

/**
 * Every environment variable the application reads. This class is the only
 * place where default values are defined.
 */
export class Env {
  @IsIn(NODE_ENVS)
  NODE_ENV: NodeEnv = 'development';

  @IsString()
  @IsNotEmpty()
  HOST: string = '0.0.0.0';

  @ToInteger()
  @IsInt()
  @Min(1)
  @Max(65_535)
  PORT: number = 3000;
}

export class EnvValidationError extends Error {
  constructor(readonly problems: string[]) {
    super(
      `Invalid environment configuration:\n${problems
        .map((problem) => `  - ${problem}`)
        .join('\n')}`,
    );
    this.name = 'EnvValidationError';
  }
}

export function validateEnv(source: Record<string, unknown>): Env {
  const known = Object.keys(new Env());
  // Unrelated variables are ignored, and empty values fall back to defaults.
  const input = Object.fromEntries(
    Object.entries(source).filter(
      ([key, value]) =>
        known.includes(key) && value !== undefined && value !== '',
    ),
  );
  const env = plainToInstance(Env, input);

  // Only constraint messages are reported, never values: some are secrets.
  const problems = validateSync(env).flatMap((error) =>
    Object.values(error.constraints ?? {}),
  );
  if (problems.length > 0) throw new EnvValidationError(problems);

  return env;
}
