import type { PostgresDataSourceOptions } from 'typeorm/driver/postgres/PostgresDataSourceOptions.js';
import type { Env } from '../../config/env';
import { TypeOrmQueryLogger } from './typeorm-query.logger';

const CONNECTION_TIMEOUT_MS = 5_000;

/** Shared by the application and the TypeORM CLI data source. */
export function createTypeOrmOptions(env: Env): PostgresDataSourceOptions {
  return {
    type: 'postgres',
    host: env.DB_HOST,
    port: env.DB_PORT,
    username: env.DB_USERNAME,
    password: env.DB_PASSWORD,
    database: env.DB_DATABASE,
    // The schema changes only through migrations.
    synchronize: false,
    migrationsRun: env.DB_MIGRATIONS_RUN,
    migrations: ['dist/infrastructure/database/migrations/*.js'],
    logger: new TypeOrmQueryLogger(env.DB_LOG_QUERIES),
    maxQueryExecutionTime: env.DB_SLOW_QUERY_MS,
    // Fail a request instead of hanging when PostgreSQL is unreachable.
    extra: { connectionTimeoutMillis: CONNECTION_TIMEOUT_MS },
  };
}
