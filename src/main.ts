import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { NestFastifyApplication } from '@nestjs/platform-fastify';
import { AppModule } from './app.module';
import {
  configureApplication,
  createApplicationOptions,
  createFastifyAdapter,
  DOCS_PATH,
} from './app.setup';
import { EnvValidationError } from './config/env';
import { loadEnv } from './config/load-env';
import { logStartupHealth } from './modules/health';
import { formatLog } from './shared/logging/format-log';

async function bootstrap(): Promise<void> {
  const env = loadEnv();
  const app = await NestFactory.create<NestFastifyApplication>(
    AppModule.register(env),
    createFastifyAdapter(env),
    createApplicationOptions(env),
  );
  await configureApplication(app, env);
  await app.listen(env.PORT, env.HOST);

  await logStartupHealth(app);
  new Logger('Bootstrap').log(
    formatLog('app_ready', {
      port: env.PORT,
      environment: env.NODE_ENV,
      docs: env.SWAGGER_ENABLED ? `/${DOCS_PATH}` : 'disabled',
    }),
  );
}

bootstrap().catch((error: unknown) => {
  // A configuration mistake needs a readable message, not a stack trace.
  console.error(error instanceof EnvValidationError ? error.message : error);
  process.exit(1);
});
