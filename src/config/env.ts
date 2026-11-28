import { isIP } from 'node:net';
import { plainToInstance, Transform } from 'class-transformer';
import {
  IsBoolean,
  IsEmail,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Length,
  Matches,
  Max,
  Min,
  MinLength,
  ValidateBy,
  validateSync,
} from 'class-validator';

const NODE_ENVS = ['development', 'test', 'production'] as const;
type NodeEnv = (typeof NODE_ENVS)[number];

const LOG_LEVELS = [
  'fatal',
  'error',
  'warn',
  'log',
  'debug',
  'verbose',
] as const;
type LogLevelName = (typeof LOG_LEVELS)[number];

const LOG_FORMATS = ['text', 'json'] as const;
type LogFormat = (typeof LOG_FORMATS)[number];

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

const ToList = () =>
  Transform(({ value }) =>
    typeof value === 'string'
      ? value
          .split(',')
          .map((item) => item.trim())
          .filter(Boolean)
      : (value as unknown),
  );

// CORS compares origins literally: no path, no trailing slash.
function isOrigin(value: unknown): boolean {
  if (typeof value !== 'string' || !URL.canParse(value)) return false;
  const url = new URL(value);
  return /^https?:$/.test(url.protocol) && url.origin === value;
}

const IsCorsOriginList = () =>
  ValidateBy({
    name: 'isCorsOriginList',
    validator: {
      validate: (value) =>
        Array.isArray(value) &&
        ((value.length === 1 && value[0] === '*') || value.every(isOrigin)),
      defaultMessage: () =>
        'CORS_ORIGINS must be "*" or a comma-separated list of origins such as https://app.example.com',
    },
  });

const PROXY_RANGES = ['loopback', 'linklocal', 'uniquelocal'];

function isProxyAddress(value: unknown): boolean {
  if (typeof value !== 'string') return false;
  if (PROXY_RANGES.includes(value)) return true;

  const [address, bits, ...rest] = value.split('/');
  const version = isIP(address);
  if (version === 0 || rest.length > 0) return false;
  if (bits === undefined) return true;
  // `/0` would trust every address, so any client could forge its IP.
  return (
    /^\d+$/.test(bits) &&
    Number(bits) > 0 &&
    Number(bits) <= (version === 4 ? 32 : 128)
  );
}

const IsProxyList = () =>
  ValidateBy({
    name: 'isProxyList',
    validator: {
      validate: (value) => Array.isArray(value) && value.every(isProxyAddress),
      defaultMessage: () =>
        `TRUST_PROXY must be a comma-separated list of proxy IPs, CIDR ranges, or ${PROXY_RANGES.join(', ')}`,
    },
  });

/** The only place where defaults are defined. */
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

  /** Comma-separated origins, or `*`. Empty disables CORS. */
  @ToList()
  @IsCorsOriginList()
  CORS_ORIGINS: string[] = [];

  /** Per client and route in each window. 0 disables all limits. */
  @ToInteger()
  @IsInt()
  @Min(0)
  RATE_LIMIT_MAX: number = 100;

  @ToInteger()
  @IsInt()
  @Min(1)
  RATE_LIMIT_TTL_SECONDS: number = 60;

  @ToInteger()
  @IsInt()
  @Min(1_024)
  BODY_LIMIT_BYTES: number = 1_048_576;

  /** `true` is rejected: any client could then forge its IP. */
  @Transform(({ value }) => (value === 'false' ? '' : (value as unknown)))
  @ToList()
  @IsProxyList()
  TRUST_PROXY: string[] = [];

  /** Defaults to `false` in production and `true` everywhere else. */
  @IsOptional()
  @ToBoolean()
  @IsBoolean()
  SWAGGER_ENABLED: boolean;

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
  DB_SSL: boolean = false;

  @ToInteger()
  @IsInt()
  @Min(1)
  @Max(1_000)
  DB_POOL_MAX: number = 10;

  /** Longest statement or idle transaction. 0 disables it. */
  @ToInteger()
  @IsInt()
  @Min(0)
  DB_TIMEOUT_MS: number = 30_000;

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

  @IsString()
  @IsNotEmpty()
  REDIS_KEY_PREFIX: string = 'nest-starter:';

  /** No default: a known secret would let anyone forge tokens. */
  @MinLength(32, {
    message:
      'JWT_SECRET is required and must be at least 32 characters (try: openssl rand -base64 48)',
  })
  JWT_SECRET: string;

  @ToInteger()
  @IsInt()
  @Min(60)
  @Max(86_400)
  JWT_ACCESS_TTL_SECONDS: number = 900;

  @ToInteger()
  @IsInt()
  @Min(1)
  @Max(365)
  REFRESH_TOKEN_TTL_DAYS: number = 30;

  @ToInteger()
  @IsInt()
  @Min(1)
  AUTH_RATE_LIMIT_MAX: number = 10;

  @IsOptional()
  @IsEmail({}, { message: 'ADMIN_EMAIL must be a valid email address' })
  ADMIN_EMAIL?: string;

  @IsOptional()
  @Length(8, 128, {
    message: 'ADMIN_PASSWORD must be between 8 and 128 characters',
  })
  ADMIN_PASSWORD?: string;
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

  // Never report values: some are secrets.
  const problems = validateSync(env).flatMap((error) =>
    Object.values(error.constraints ?? {}),
  );
  if (Boolean(env.ADMIN_EMAIL) !== Boolean(env.ADMIN_PASSWORD)) {
    problems.push('ADMIN_EMAIL and ADMIN_PASSWORD must be set together');
  }
  if (problems.length > 0) throw new EnvValidationError(problems);

  const production = env.NODE_ENV === 'production';
  env.LOG_FORMAT ??= production ? 'json' : 'text';
  env.SWAGGER_ENABLED ??= !production;

  return env;
}
