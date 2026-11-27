import { existsSync } from 'node:fs';
import { Env, validateEnv } from './env';

/** Reads `.env` (without overriding real variables) and validates the result. */
export function loadEnv(): Env {
  if (existsSync('.env')) process.loadEnvFile('.env');
  return validateEnv(process.env);
}
