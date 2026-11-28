import { existsSync } from 'node:fs';
import { Env, validateEnv } from './env';

/** `.env` never overrides real variables. */
export function loadEnv(): Env {
  if (existsSync('.env')) process.loadEnvFile('.env');
  return validateEnv(process.env);
}
