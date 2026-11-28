import { readFileSync } from 'node:fs';
import { EnvValidationError, validateEnv as validateStrict } from './env';

const JWT_SECRET = 'test-secret-that-is-at-least-32-characters';

// Supplies the one required variable, so each test states only what it checks.
const validateEnv = (source: Record<string, string>) =>
  validateStrict({ JWT_SECRET, ...source });

describe('validateEnv', () => {
  it('applies defaults to missing and empty variables', () => {
    expect(validateEnv({ PORT: '' })).toMatchObject({
      NODE_ENV: 'development',
      PORT: 3000,
    });
  });

  it('converts numeric strings', () => {
    expect(validateEnv({ PORT: '8080' }).PORT).toBe(8080);
  });

  it('ignores unrelated variables', () => {
    expect(validateEnv({ HOME: '/root' })).not.toHaveProperty('HOME');
  });

  it.each(['abc', '80.5', '0', '70000', ' 80'])('rejects PORT=%j', (PORT) => {
    expect(() => validateEnv({ PORT })).toThrow(EnvValidationError);
  });

  it('splits the CORS origin list', () => {
    expect(
      validateEnv({ CORS_ORIGINS: 'http://a.test:5173, https://b.test' })
        .CORS_ORIGINS,
    ).toEqual(['http://a.test:5173', 'https://b.test']);
    expect(validateEnv({ CORS_ORIGINS: '*' }).CORS_ORIGINS).toEqual(['*']);
  });

  it.each(['https://a.test/', 'a.test', 'ftp://a.test', '*,https://a.test'])(
    'rejects CORS_ORIGINS=%j',
    (CORS_ORIGINS) => {
      expect(() => validateEnv({ CORS_ORIGINS })).toThrow(EnvValidationError);
    },
  );

  it.each(['yes', '1', 'TRUE'])('rejects TRUST_PROXY=%j', (TRUST_PROXY) => {
    expect(() => validateEnv({ TRUST_PROXY })).toThrow(EnvValidationError);
  });

  it.each([undefined, '', 'too-short'])(
    'refuses to start with JWT_SECRET=%j',
    (secret) => {
      expect(() => validateStrict({ JWT_SECRET: secret })).toThrow(
        /JWT_SECRET is required/,
      );
    },
  );

  it('requires the admin variables to be set together', () => {
    expect(() => validateEnv({ ADMIN_EMAIL: 'a@example.com' })).toThrow(
      /must be set together/,
    );
    expect(() => validateEnv({ ADMIN_PASSWORD: 'long-enough' })).toThrow(
      /must be set together/,
    );
  });

  it('derives defaults from NODE_ENV', () => {
    expect(validateEnv({ NODE_ENV: 'production' })).toMatchObject({
      LOG_FORMAT: 'json',
      SWAGGER_ENABLED: false,
    });
    expect(validateEnv({})).toMatchObject({
      LOG_FORMAT: 'text',
      SWAGGER_ENABLED: true,
    });
  });

  it('never repeats the rejected value in the message', () => {
    expect(() =>
      validateEnv({
        REDIS_URL: 'http://:hunter2@host',
        JWT_SECRET: 'hunter2',
      }),
    ).toThrow(/^(?![\s\S]*hunter2)/);
  });

  it('reports every problem at once', () => {
    expect(() => validateEnv({ PORT: 'x', NODE_ENV: 'staging' })).toThrow(
      /NODE_ENV[\s\S]*PORT|PORT[\s\S]*NODE_ENV/,
    );
  });
});

describe('documented defaults', () => {
  // JWT_SECRET has no default.
  const { JWT_SECRET: _required, ...defaults } = validateEnv(
    {},
  ) as unknown as Record<string, string | number | boolean | undefined>;

  it('keeps .env.example in sync with the code', () => {
    const documented = [
      ...readFileSync('.env.example', 'utf8').matchAll(/^# (\w+)=(.*)$/gm),
    ];

    expect(documented.map(([, key]) => key).sort()).toEqual(
      expect.arrayContaining(Object.keys(defaults).sort()),
    );
    for (const [, key, value] of documented) {
      if (key in defaults) {
        expect([key, String(defaults[key] ?? '')]).toEqual([key, value]);
      }
    }
  });

  it('keeps Docker Compose fallbacks in sync with the code', () => {
    const fallbacks = readFileSync('docker-compose.yml', 'utf8').matchAll(
      /(?<!\$)\$\{(\w+):-([^}]*)\}/g,
    );

    for (const [, key, value] of fallbacks) {
      if (key in defaults) {
        expect([key, String(defaults[key])]).toEqual([key, value]);
      }
    }
  });
});
