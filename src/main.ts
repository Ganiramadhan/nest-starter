import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { EnvValidationError } from './config/env';
import { loadEnv } from './config/load-env';

async function bootstrap(): Promise<void> {
  const env = loadEnv();
  const app = await NestFactory.create(AppModule.register(env));
  await app.listen(env.PORT, env.HOST);
}

bootstrap().catch((error: unknown) => {
  // A configuration mistake needs a readable message, not a stack trace.
  console.error(error instanceof EnvValidationError ? error.message : error);
  process.exit(1);
});
