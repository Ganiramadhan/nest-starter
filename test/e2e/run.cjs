// Runs the e2e specs on a temporary database. Needs `pnpm run build`.
const { spawn } = require('node:child_process');
const { randomBytes } = require('node:crypto');
const path = require('node:path');
const { Client } = require('pg');

const REDIS_DATABASE = 15;
const databaseName = `nest_starter_e2e_${process.pid}_${randomBytes(3).toString('hex')}`;

const fromDist = (file) => require(path.resolve('dist', file));

async function main() {
  // Tests need their own secret, whatever the local .env contains.
  process.env.JWT_SECRET = randomBytes(48).toString('base64');
  const env = fromDist('config/load-env').loadEnv();

  const redisUrl = new URL(env.REDIS_URL);
  redisUrl.pathname = `/${REDIS_DATABASE}`;

  const admin = new Client({
    host: env.DB_HOST,
    port: env.DB_PORT,
    user: env.DB_USERNAME,
    password: env.DB_PASSWORD,
    ssl: env.DB_SSL ? { rejectUnauthorized: true } : false,
    database: 'postgres',
  });
  await admin.connect();

  let created = false;
  try {
    await admin.query(`CREATE DATABASE "${databaseName}"`);
    created = true;

    // Values set here win over .env, which never overrides real variables.
    Object.assign(process.env, {
      NODE_ENV: 'test',
      DB_DATABASE: databaseName,
      DB_MIGRATIONS_RUN: 'false',
      DB_LOG_QUERIES: 'false',
      REDIS_URL: redisUrl.toString(),
      // Rate limit counters of an earlier run must not affect this one.
      REDIS_KEY_PREFIX: `${databaseName}:`,
      LOG_LEVEL: 'fatal',
      LOG_FORMAT: 'text',
      CORS_ORIGINS: '',
      SWAGGER_ENABLED: 'true',
      RATE_LIMIT_MAX: '0',
      TRUST_PROXY: 'false',
    });

    // Required only now, so that it reads the environment set above.
    const dataSource = fromDist('infrastructure/database/data-source').default;
    await dataSource.initialize();
    try {
      await dataSource.runMigrations();
    } finally {
      await dataSource.destroy();
    }

    process.exitCode = await runJest();
  } finally {
    if (created) {
      await admin.query(`DROP DATABASE "${databaseName}" WITH (FORCE)`);
    }
    await admin.end();
  }
}

function runJest() {
  return new Promise((resolve, reject) => {
    const jest = spawn(
      process.execPath,
      [
        '--experimental-vm-modules',
        require.resolve('jest/bin/jest'),
        '--config',
        './test/jest-e2e.json',
        '--runInBand',
        ...process.argv.slice(2),
      ],
      { stdio: 'inherit', env: process.env },
    );
    // Ctrl+C reaches Jest too. Staying alive lets the database be dropped.
    const ignore = () => {};
    process.on('SIGINT', ignore);
    jest.on('error', reject);
    jest.on('exit', (code) => {
      process.off('SIGINT', ignore);
      resolve(code ?? 1);
    });
  });
}

main().catch((error) => {
  console.error('E2E setup or execution failed:', error);
  process.exitCode = 1;
});
