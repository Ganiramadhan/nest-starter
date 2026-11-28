import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { createApplicationOptions } from './app.setup';
import { loadEnv } from './config/load-env';
import { seedItems } from './modules/items';
import { seedAdmin } from './modules/users';
import { formatLog } from './shared/logging/format-log';

/** Inserts initial data through the use cases, so business rules apply. */
async function seed(): Promise<void> {
  const env = loadEnv();
  const app = await NestFactory.createApplicationContext(
    AppModule.register(env),
    createApplicationOptions(env),
  );

  try {
    const logger = new Logger('Seed');

    if (env.ADMIN_EMAIL && env.ADMIN_PASSWORD) {
      const admin = await seedAdmin(app, {
        email: env.ADMIN_EMAIL,
        password: env.ADMIN_PASSWORD,
      });
      logger.log(formatLog('seed_admin', { result: admin }));
    } else {
      logger.warn(
        formatLog('seed_admin', { result: 'skipped_not_configured' }),
      );
    }

    // Sample data has no place in a production database.
    if (env.NODE_ENV !== 'production') {
      logger.log(formatLog('seed_items', { ...(await seedItems(app)) }));
    }
  } finally {
    await app.close();
  }
}

seed().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
