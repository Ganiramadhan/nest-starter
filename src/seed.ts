import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { createApplicationOptions } from './app.setup';
import { loadEnv } from './config/load-env';
import { seedItems } from './modules/items';
import { formatLog } from './shared/logging/format-log';

/** Inserts sample data through the use cases, so business rules apply. */
async function seed(): Promise<void> {
  const env = loadEnv();
  const app = await NestFactory.createApplicationContext(
    AppModule.register(env),
    createApplicationOptions(env),
  );

  try {
    const logger = new Logger('Seed');
    logger.log(formatLog('seed_items', { ...(await seedItems(app)) }));
  } finally {
    await app.close();
  }
}

seed().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
