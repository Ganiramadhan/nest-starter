import { plainToInstance, Transform } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  Max,
  Min,
  validateSync,
} from 'class-validator';

export const NODE_ENVS = ['development', 'test', 'production'] as const;
export type NodeEnv = (typeof NODE_ENVS)[number];

export const LOG_LEVELS = [
  'fatal',
  'error',
  'warn',
  'log',
  'debug',
  'verbose',
] as const;
export type LogLevelName = (typeof LOG_LEVELS)[number];

export const LOG_FORMATS = ['text', 'json'] as const;
export type LogFormat = (typeof LOG_FORMATS)[number];

// Anything that is not a plain integer is kept as is, so validation rejects it.
const ToInteger = () =>
  Transform(({ value }) =>
    typeof value === 'string' && /^-?\d+$/.test(value) ? Number(value) : value,
  );

const ToBoolean = () =>
  Transform(({ value }) => {
    if (value === 'true') return true;
    if (value === 'false') return false;
    return value as unknown;
  });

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

  @IsIn(LOG_LEVELS)
  LOG_LEVEL: LogLevelName = 'log';

  /** Defaults to `json` in production and `text` everywhere else. */
  @IsOptional()
  @IsIn(LOG_FORMATS)
  LOG_FORMAT: LogFormat;

  /** Any non-empty value turns colors off. */
  @IsOptional()
  @IsString()
  NO_COLOR?: string;

  @IsString()
  @IsNotEmpty()
  DB_HOST: string = 'localhost';

  @ToInteger()
  @IsInt()
  @Min(1)
  @Max(65_535)
  DB_PORT: number = 5442;

  @IsString()
  @IsNotEmpty()
  DB_USERNAME: string = 'postgres';

  @IsString()
  @IsNotEmpty()
  DB_PASSWORD: string = 'postgres';

  @IsString()
  @IsNotEmpty()
  DB_DATABASE: string = 'nest_starter';

  @ToBoolean()
  @IsBoolean()
  DB_MIGRATIONS_RUN: boolean = false;

  @ToBoolean()
  @IsBoolean()
  DB_LOG_QUERIES: boolean = false;

  /** 0 disables slow query detection. */
  @ToInteger()
  @IsInt()
  @Min(0)
  DB_SLOW_QUERY_MS: number = 200;

  @Matches(/^rediss?:\/\/\S+$/, {
    message: 'REDIS_URL must be a redis:// or rediss:// URL',
  })
  REDIS_URL: string = 'redis://localhost:6392';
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

  // Defaults that depend on another variable.
  env.LOG_FORMAT ??= env.NODE_ENV === 'production' ? 'json' : 'text';

  return env;
}
