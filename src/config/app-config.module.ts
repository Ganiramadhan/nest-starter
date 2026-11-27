import { ConfigModule, ConfigService } from '@nestjs/config';
import { Env } from './env';

export type AppConfig = ConfigService<Env, true>;

/** Exposes an already validated environment through `ConfigService`. */
export function createConfigModule(env: Env) {
  return ConfigModule.forRoot({
    isGlobal: true,
    ignoreEnvFile: true,
    skipProcessEnv: true,
    validatePredefined: false,
    validate: () => Object.fromEntries(Object.entries(env)),
  });
}
